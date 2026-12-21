import { findOneAndUpdate, findById, findByIdAndUpdate, find } from '../models/Product.js';

const createHttpError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

/**
 * Atomically deduct stock for multiple sale items.
 * Prevents overselling by enforcing `stock >= quantity` in the MongoDB update filter.
 * If a non-transactional standalone MongoDB fails midway, previously deducted items are rolled back.
 */
const deductStock = async (items, session = null) => {
  const deducted = [];

  try {
    for (const item of items) {
      const updated = await findOneAndUpdate(
        {
          _id: item.product,
          stock: { $gte: item.quantity },
        },
        {
          $inc: { stock: -item.quantity },
        },
        {
          new: true,
          session: session || undefined,
        }
      );

      if (!updated) {
        const existing = await findById(item.product).session(session || null);
        if (!existing) {
          throw createHttpError(404, `Product not found (${item.product})`);
        }
        throw createHttpError(
          400,
          `Insufficient stock for "${existing.name}" (SKU: ${existing.sku}). Available: ${existing.stock}, Requested: ${item.quantity}`
        );
      }

      deducted.push({ product: item.product, quantity: item.quantity });
    }
  } catch (err) {
    // Manual compensating rollback when running without MongoDB replica set transactions
    if (!session && deducted.length > 0) {
      for (const rev of deducted) {
        await findByIdAndUpdate(rev.product, { $inc: { stock: rev.quantity } });
      }
    }
    throw err;
  }
};

/**
 * Restore stock (e.g. when a completed sale is cancelled or deleted).
 */
const restoreStock = async (items, session = null) => {
  for (const item of items) {
    await findByIdAndUpdate(
      item.product,
      { $inc: { stock: item.quantity } },
      { session: session || undefined }
    );
  }
};

/**
 * Add stock when a purchase order is received.
 */
const addStock = async (items, session = null, updateCostPrice = true) => {
  for (const item of items) {
    const update = { $inc: { stock: item.quantity } };
    if (updateCostPrice && typeof item.unitCost === 'number' && item.unitCost >= 0) {
      update.$set = { costPrice: item.unitCost };
    }
    const updated = await findByIdAndUpdate(item.product, update, {
      new: true,
      session: session || undefined,
    });
    if (!updated) {
      throw createHttpError(404, `Product not found (${item.product})`);
    }
  }
};

/**
 * Deduct stock when reversing a received purchase, validating available stock.
 */
const reversePurchaseStock = async (items, session = null) => {
  return deductStock(items, session);
};

/**
 * Fetch products where stock <= minStockLevel.
 */
const getLowStockProducts = async () => {
  return find({
    status: { $ne: 'discontinued' },
    $expr: { $lte: ['$stock', '$minStockLevel'] },
  })
    .populate('category', 'name')
    .sort({ stock: 1 });
};

/**
 * Adjust a single product's stock manually (e.g., stock count audit or restock).
 */
const adjustProductStock = async (productId, { quantityChange, newStock, minStockLevel }) => {
  const product = await findById(productId);
  if (!product) {
    throw createHttpError(404, 'Product not found');
  }

  if (typeof newStock === 'number') {
    if (newStock < 0) {
      throw createHttpError(400, 'Stock quantity cannot be negative');
    }
    product.stock = newStock;
  } else if (typeof quantityChange === 'number') {
    const target = product.stock + quantityChange;
    if (target < 0) {
      throw createHttpError(400, `Stock cannot fall below zero (current: ${product.stock})`);
    }
    product.stock = target;
  }

  if (typeof minStockLevel === 'number') {
    if (minStockLevel < 0) {
      throw createHttpError(400, 'Minimum stock level cannot be negative');
    }
    product.minStockLevel = minStockLevel;
  }

  await product.save();
  return product.populate('category', 'name');
};

export default {
  deductStock,
  restoreStock,
  addStock,
  reversePurchaseStock,
  getLowStockProducts,
  adjustProductStock,
};
