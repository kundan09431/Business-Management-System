import { find, countDocuments, aggregate } from '../models/Product.js';
import inventoryService from '../services/inventoryService.js';
import { success } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parseListQuery, buildPaginationMeta, escapeRegex }from '../utils/queryFeatures.js';


const getInventoryOverview = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort, search } = parseListQuery(
    req.query,
    ['stock', 'name', 'sku', 'minStockLevel', 'sellingPrice'],
    'stock'
  );

  const filter = {};
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { supplier: regex }];
  }
  if (req.query.category) filter.category = req.query.category;
  if (req.query.stockState === 'out') {
    filter.stock = 0;
  } else if (req.query.stockState === 'low') {
    filter.stock = { $gt: 0 };
    filter.$expr = { $lte: ['$stock', '$minStockLevel'] };
  } else if (req.query.stockState === 'healthy') {
    filter.$expr = { $gt: ['$stock', '$minStockLevel'] };
  }

  const [items, total, summaryAgg] = await Promise.all([
    find(filter).populate('category', 'name').sort(sort).skip(skip).limit(limit),
    countDocuments(filter),
    aggregate([
      {
        $group: {
          _id: null,
          totalSkus: { $sum: 1 },
          totalUnits: { $sum: '$stock' },
          totalInventoryValue: { $sum: { $multiply: ['$stock', '$costPrice'] } },
          totalRetailValue: { $sum: { $multiply: ['$stock', '$sellingPrice'] } },
          outOfStockCount: {
            $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] },
          },
          lowStockCount: {
            $sum: {
              $cond: [{ $lte: ['$stock', '$minStockLevel'] }, 1, 0],
            },
          },
        },
      },
    ]),
  ]);

  const summary = summaryAgg[0] || {
    totalSkus: 0,
    totalUnits: 0,
    totalInventoryValue: 0,
    totalRetailValue: 0,
    outOfStockCount: 0,
    lowStockCount: 0,
  };

  return success(
    res,
    200,
    'Inventory overview retrieved',
    { items, summary },
    buildPaginationMeta(total, page, limit)
  );
});

const getLowStockAlerts = asyncHandler(async (req, res) => {
  const alerts = await inventoryService.getLowStockProducts();
  return success(res, 200, 'Low-stock alerts retrieved', alerts);
});

const adjustStock = asyncHandler(async (req, res) => {
  const { quantityChange, newStock, minStockLevel } = req.body;
  const updated = await inventoryService.adjustProductStock(req.params.productId, {
    quantityChange: quantityChange !== undefined ? Number(quantityChange) : undefined,
    newStock: newStock !== undefined ? Number(newStock) : undefined,
    minStockLevel: minStockLevel !== undefined ? Number(minStockLevel) : undefined,
  });
  return success(res, 200, 'Inventory stock adjusted successfully', updated);
});

export { getInventoryOverview, getLowStockAlerts, adjustStock };
export default {
  getInventoryOverview,
  getLowStockAlerts,
  adjustStock,
};
