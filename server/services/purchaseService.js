import Purchase, { findOne, findById, findByIdAndDelete } from '../models/Purchase.js';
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

const computePaymentStatus = (paidAmount, totalAmount, purchaseStatus = 'received') => {
  if (purchaseStatus === 'cancelled') return 'cancelled';
  if (paidAmount >= totalAmount) return 'paid';
  if (paidAmount > 0) return 'partial';
  return 'pending';
};

/**
 * Create a purchase order, increment product stock if status is 'received', and record expense transaction.
 */
const createPurchase = async (payload, userId) => {
  const {
    supplierName,
    supplierEmail = '',
    supplierPhone = '',
    items,
    taxRate = 0,
    shippingCost = 0,
    paidAmount,
    paymentMethod = 'bank_transfer',
    status = 'received',
    purchaseDate,
    notes = '',
    idempotencyKey,
  } = payload;

  if (idempotencyKey) {
    const existing = await findOne({ idempotencyKey })
      .populate('createdBy', 'name email')
      .populate('items.product', 'name sku');
    if (existing) {
      return { purchase: existing, deduplicated: true };
    }
  }

  return runWithOptionalTransaction(async (session) => {
    const requestedMap = new Map();
    for (const rawItem of items) {
      const pid = String(rawItem.product);
      const qty = Number(rawItem.quantity);
      if (!Number.isFinite(qty) || qty < 1) {
        throw createHttpError(400, 'Each purchase item must have a quantity of at least 1');
      }
      requestedMap.set(pid, {
        quantity: (requestedMap.get(pid)?.quantity || 0) + qty,
        unitCost: rawItem.unitCost,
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
      const unitCost =
        typeof reqItem.unitCost === 'number' && reqItem.unitCost >= 0
          ? roundMoney(reqItem.unitCost)
          : roundMoney(prod.costPrice);
      const lineTotal = roundMoney(unitCost * reqItem.quantity);
      subtotal = roundMoney(subtotal + lineTotal);

      normalizedItems.push({
        product: prod._id,
        productName: prod.name,
        sku: prod.sku,
        quantity: reqItem.quantity,
        unitCost,
        total: lineTotal,
      });
    }

    const cleanTaxRate = Math.min(100, Math.max(0, Number(taxRate) || 0));
    const taxAmount = roundMoney((subtotal * cleanTaxRate) / 100);
    const cleanShipping = Math.max(0, roundMoney(shippingCost));
    const totalAmount = roundMoney(subtotal + taxAmount + cleanShipping);

    const effectivePaid =
      typeof paidAmount === 'number' && paidAmount >= 0
        ? Math.min(totalAmount, roundMoney(paidAmount))
        : status === 'cancelled'
          ? 0
          : totalAmount;
    const paymentStatus = computePaymentStatus(effectivePaid, totalAmount, status);

    if (status === 'received') {
      await inventoryService.addStock(normalizedItems, session, true);
    }

    const purchaseDoc = new Purchase({
      supplierName,
      supplierEmail,
      supplierPhone,
      createdBy: userId,
      items: normalizedItems,
      subtotal,
      taxRate: cleanTaxRate,
      taxAmount,
      shippingCost: cleanShipping,
      totalAmount,
      paidAmount: effectivePaid,
      paymentMethod,
      paymentStatus,
      status,
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      notes,
      idempotencyKey: idempotencyKey || undefined,
    });

    await purchaseDoc.save({ session: session || undefined });

    if (effectivePaid > 0 && status !== 'cancelled') {
      await findOneAndUpdate(
        { referenceType: 'Purchase', referenceId: purchaseDoc._id, type: 'expense' },
        {
          $setOnInsert: {
            type: 'expense',
            category: 'purchase',
            amount: effectivePaid,
            paymentMethod,
            status: 'completed',
            referenceType: 'Purchase',
            referenceId: purchaseDoc._id,
            referenceNumber: purchaseDoc.purchaseNumber,
            description: `Supplier payment for ${purchaseDoc.purchaseNumber} (${supplierName})`,
            performedBy: userId,
            transactionDate: purchaseDoc.purchaseDate,
          },
        },
        { upsert: true, new: true, session: session || undefined }
      );
    }

    const populated = await findById(purchaseDoc._id)
      .populate('createdBy', 'name email')
      .populate('items.product', 'name sku')
      .session(session || null);

    return { purchase: populated, deduplicated: false };
  });
};

/**
 * Update purchase status (e.g. pending -> received adds stock; received -> cancelled reverses stock)
 * and payment status cleanly.
 */
const updatePurchase = async (purchaseId, updates, userId) => {
  return runWithOptionalTransaction(async (session) => {
    const purchase = await findById(purchaseId).session(session || null);
    if (!purchase) {
      throw createHttpError(404, 'Purchase order not found');
    }

    const previousStatus = purchase.status;
    const nextStatus = updates.status || previousStatus;

    if (previousStatus === 'cancelled' && nextStatus !== 'cancelled') {
      throw createHttpError(400, 'Cancelled purchase orders cannot be reopened');
    }

    if (previousStatus === 'pending' && nextStatus === 'received') {
      await inventoryService.addStock(purchase.items, session, true);
    } else if (previousStatus === 'received' && nextStatus === 'cancelled') {
      await inventoryService.reversePurchaseStock(purchase.items, session);
    }

    purchase.status = nextStatus;

    if (nextStatus === 'cancelled') {
      purchase.paymentStatus = 'cancelled';
      await updateMany(
        { referenceType: 'Purchase', referenceId: purchase._id, type: 'expense' },
        { $set: { status: 'reversed' } },
        { session: session || undefined }
      );
    } else {
      if (typeof updates.paidAmount === 'number') {
        if (updates.paidAmount < 0 || updates.paidAmount > purchase.totalAmount) {
          throw createHttpError(400, `Paid amount must be between 0 and ${purchase.totalAmount}`);
        }
        purchase.paidAmount = roundMoney(updates.paidAmount);
      }
      if (updates.paymentMethod) {
        purchase.paymentMethod = updates.paymentMethod;
      }
      if (typeof updates.notes === 'string') {
        purchase.notes = updates.notes;
      }
      purchase.paymentStatus = computePaymentStatus(
        purchase.paidAmount,
        purchase.totalAmount,
        purchase.status
      );

      if (purchase.paidAmount > 0) {
        const existingTxn = await _findOne({
          referenceType: 'Purchase',
          referenceId: purchase._id,
          type: 'expense',
        }).session(session || null);

        if (existingTxn) {
          existingTxn.amount = purchase.paidAmount;
          existingTxn.paymentMethod = purchase.paymentMethod;
          existingTxn.status = 'completed';
          await existingTxn.save({ session: session || undefined });
        } else {
          await create(
            [
              {
                type: 'expense',
                category: 'purchase',
                amount: purchase.paidAmount,
                paymentMethod: purchase.paymentMethod,
                status: 'completed',
                referenceType: 'Purchase',
                referenceId: purchase._id,
                referenceNumber: purchase.purchaseNumber,
                description: `Supplier payment for ${purchase.purchaseNumber} (${purchase.supplierName})`,
                performedBy: userId,
                transactionDate: new Date(),
              },
            ],
            { session: session || undefined }
          );
        }
      }
    }

    await purchase.save({ session: session || undefined });

    return findById(purchase._id)
      .populate('createdBy', 'name email')
      .populate('items.product', 'name sku');
  });
};

/**
 * Delete purchase order and revert stock if it had been received.
 */
const deletePurchase = async (purchaseId) => {
  return runWithOptionalTransaction(async (session) => {
    const purchase = await findById(purchaseId).session(session || null);
    if (!purchase) {
      throw createHttpError(404, 'Purchase order not found');
    }

    if (purchase.status === 'received') {
      await inventoryService.reversePurchaseStock(purchase.items, session);
    }

    await deleteMany(
      { referenceType: 'Purchase', referenceId: purchase._id },
      { session: session || undefined }
    );
    await findByIdAndDelete(purchase._id, { session: session || undefined });

    return purchase;
  });
};

export default { createPurchase, updatePurchase, deletePurchase };
