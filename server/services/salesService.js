import Sale, { findOne, findById, findByIdAndDelete } from '../models/Sale.js';
import { findById as _findById, findByIdAndUpdate } from '../models/Customer.js';
import { find } from '../models/Product.js';
import { findOneAndUpdate, updateMany, findOne as _findOne, create, deleteMany } from '../models/Transaction.js';
import inventoryService from './inventoryService.js';
import { runWithOptionalTransaction } from './transactionHelper.js';

const createHttpError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const roundMoney = (val) => Math.round((Number(val) + Number.EPSILON) * 100) / 100;

const computePaymentStatus = (paidAmount, totalAmount, saleStatus = 'completed') => {
  if (saleStatus === 'cancelled') return 'cancelled';
  if (paidAmount >= totalAmount) return 'paid';
  if (paidAmount > 0) return 'partial';
  return 'pending';
};

/**
 * Create a sale, deduct product stock, update customer metrics, and log transaction atomically.
 */
const createSale = async (payload, userId) => {
  const {
    customer: customerId,
    items,
    taxRate = 0,
    discount = 0,
    paidAmount,
    paymentMethod = 'cash',
    saleDate,
    notes = '',
    idempotencyKey,
  } = payload;

  if (idempotencyKey) {
    const existingSale = await findOne({ idempotencyKey })
      .populate('customer', 'name email phone customerCode')
      .populate('soldBy', 'name email')
      .populate('items.product', 'name sku');
    if (existingSale) {
      return { sale: existingSale, deduplicated: true };
    }
  }

  return runWithOptionalTransaction(async (session) => {
    const customer = await _findById(customerId).session(session || null);
    if (!customer) {
      throw createHttpError(404, 'Customer not found');
    }

    // Aggregate quantities per product in case the payload lists the same product twice
    const requestedMap = new Map();
    for (const rawItem of items) {
      const pid = String(rawItem.product);
      const qty = Number(rawItem.quantity);
      if (!Number.isFinite(qty) || qty < 1) {
        throw createHttpError(400, 'Each sale item must have a quantity of at least 1');
      }
      requestedMap.set(pid, {
        quantity: (requestedMap.get(pid)?.quantity || 0) + qty,
        unitPrice: rawItem.unitPrice,
      });
    }

    const productIds = Array.from(requestedMap.keys());
    const products = await find({ _id: { $in: productIds } }).session(session || null);
    const productById = new Map(products.map((p) => [String(p._id), p]));

    const normalizedItems = [];
    let subtotal = 0;

    for (const [pid, reqItem] of requestedMap.entries()) {
      const prod = productById.get(pid);
      if (!prod) {
        throw createHttpError(404, `Product not found (${pid})`);
      }
      if (prod.status === 'discontinued') {
        throw createHttpError(400, `Product "${prod.name}" is discontinued and cannot be sold`);
      }

      const unitPrice =
        typeof reqItem.unitPrice === 'number' && reqItem.unitPrice >= 0
          ? roundMoney(reqItem.unitPrice)
          : roundMoney(prod.sellingPrice);
      const lineTotal = roundMoney(unitPrice * reqItem.quantity);
      subtotal = roundMoney(subtotal + lineTotal);

      normalizedItems.push({
        product: prod._id,
        productName: prod.name,
        sku: prod.sku,
        quantity: reqItem.quantity,
        unitPrice,
        total: lineTotal,
      });
    }

    const cleanDiscount = Math.min(subtotal, Math.max(0, roundMoney(discount)));
    const taxableBase = Math.max(0, roundMoney(subtotal - cleanDiscount));
    const cleanTaxRate = Math.min(100, Math.max(0, Number(taxRate) || 0));
    const taxAmount = roundMoney((taxableBase * cleanTaxRate) / 100);
    const totalAmount = roundMoney(taxableBase + taxAmount);

    const effectivePaid =
      typeof paidAmount === 'number' && paidAmount >= 0
        ? Math.min(totalAmount, roundMoney(paidAmount))
        : totalAmount;
    const paymentStatus = computePaymentStatus(effectivePaid, totalAmount, 'completed');

    // Deduct stock atomically (throws if insufficient stock)
    await inventoryService.deductStock(normalizedItems, session);

    const saleDoc = new Sale({
      customer: customer._id,
      soldBy: userId,
      items: normalizedItems,
      subtotal,
      taxRate: cleanTaxRate,
      taxAmount,
      discount: cleanDiscount,
      totalAmount,
      paidAmount: effectivePaid,
      paymentMethod,
      paymentStatus,
      status: 'completed',
      saleDate: saleDate ? new Date(saleDate) : new Date(),
      notes,
      idempotencyKey: idempotencyKey || undefined,
    });

    await saleDoc.save({ session: session || undefined });

    await findByIdAndUpdate(
      customer._id,
      { $inc: { totalOrders: 1, totalSpent: totalAmount } },
      { session: session || undefined }
    );

    if (effectivePaid > 0) {
      await findOneAndUpdate(
        { referenceType: 'Sale', referenceId: saleDoc._id, type: 'income' },
        {
          $setOnInsert: {
            type: 'income',
            category: 'sale',
            amount: effectivePaid,
            paymentMethod,
            status: 'completed',
            referenceType: 'Sale',
            referenceId: saleDoc._id,
            referenceNumber: saleDoc.invoiceNumber,
            description: `Payment received for Sale ${saleDoc.invoiceNumber} (${customer.name})`,
            performedBy: userId,
            transactionDate: saleDoc.saleDate,
          },
        },
        { upsert: true, new: true, session: session || undefined }
      );
    }

    const populated = await findById(saleDoc._id)
      .populate('customer', 'name email phone customerCode')
      .populate('soldBy', 'name email')
      .populate('items.product', 'name sku')
      .session(session || null);

    return { sale: populated, deduplicated: false };
  });
};

/**
 * Update a sale's payment details or cancel a sale (restoring stock & reversing financials).
 */
const updateSale = async (saleId, updates, userId) => {
  return runWithOptionalTransaction(async (session) => {
    const sale = await findById(saleId).session(session || null);
    if (!sale) {
      throw createHttpError(404, 'Sale record not found');
    }

    const previousStatus = sale.status;
    const previousPaid = sale.paidAmount;

    if (updates.status === 'cancelled' && previousStatus !== 'cancelled') {
      await inventoryService.restoreStock(sale.items, session);
      await findByIdAndUpdate(
        sale.customer,
        { $inc: { totalOrders: -1, totalSpent: -sale.totalAmount } },
        { session: session || undefined }
      );

      sale.status = 'cancelled';
      sale.paymentStatus = 'cancelled';

      // Reverse existing income transaction if one exists
      await updateMany(
        { referenceType: 'Sale', referenceId: sale._id, type: 'income' },
        { $set: { status: 'reversed' } },
        { session: session || undefined }
      );
    } else if (previousStatus === 'cancelled' && updates.status === 'completed') {
      throw createHttpError(400, 'Cancelled sales cannot be reactivated. Please create a new sale.');
    } else {
      if (typeof updates.paidAmount === 'number') {
        if (updates.paidAmount < 0 || updates.paidAmount > sale.totalAmount) {
          throw createHttpError(400, `Paid amount must be between 0 and ${sale.totalAmount}`);
        }
        sale.paidAmount = roundMoney(updates.paidAmount);
      }
      if (updates.paymentMethod) {
        sale.paymentMethod = updates.paymentMethod;
      }
      if (typeof updates.notes === 'string') {
        sale.notes = updates.notes;
      }
      sale.paymentStatus = computePaymentStatus(sale.paidAmount, sale.totalAmount, sale.status);

      // Sync linked transaction cleanly without duplicating
      if (sale.paidAmount > 0) {
        const existingTxn = await _findOne({
          referenceType: 'Sale',
          referenceId: sale._id,
          type: 'income',
        }).session(session || null);

        if (existingTxn) {
          existingTxn.amount = sale.paidAmount;
          existingTxn.paymentMethod = sale.paymentMethod;
          existingTxn.status = 'completed';
          await existingTxn.save({ session: session || undefined });
        } else if (previousPaid === 0 || sale.paidAmount > 0) {
          const customer = await _findById(sale.customer).session(session || null);
          await create(
            [
              {
                type: 'income',
                category: 'sale',
                amount: sale.paidAmount,
                paymentMethod: sale.paymentMethod,
                status: 'completed',
                referenceType: 'Sale',
                referenceId: sale._id,
                referenceNumber: sale.invoiceNumber,
                description: `Payment received for Sale ${sale.invoiceNumber} (${customer?.name || 'Customer'})`,
                performedBy: userId,
                transactionDate: new Date(),
              },
            ],
            { session: session || undefined }
          );
        }
      }
    }

    await sale.save({ session: session || undefined });

    return findById(sale._id)
      .populate('customer', 'name email phone customerCode')
      .populate('soldBy', 'name email')
      .populate('items.product', 'name sku');
  });
};

/**
 * Delete a sale record and restore stock/customer stats if it was active.
 */
const deleteSale = async (saleId) => {
  return runWithOptionalTransaction(async (session) => {
    const sale = await findById(saleId).session(session || null);
    if (!sale) {
      throw createHttpError(404, 'Sale record not found');
    }

    if (sale.status === 'completed') {
      await inventoryService.restoreStock(sale.items, session);
      await findByIdAndUpdate(
        sale.customer,
        { $inc: { totalOrders: -1, totalSpent: -sale.totalAmount } },
        { session: session || undefined }
      );
    }

    await deleteMany(
      { referenceType: 'Sale', referenceId: sale._id },
      { session: session || undefined }
    );
    await findByIdAndDelete(sale._id, { session: session || undefined });

    return sale;
  });
};

export default { createSale, updateSale, deleteSale };
