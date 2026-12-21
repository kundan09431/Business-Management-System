import { aggregate } from '../models/Sale.js';
import { aggregate as _aggregate } from '../models/Purchase.js';
import { aggregate as __aggregate } from '../models/Transaction.js';
import { find } from '../models/Customer.js';
import { aggregate as ___aggregate } from '../models/Product.js';
import { success } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * @desc    Comprehensive analytics & financial reports
 * @route   GET /api/reports
 * @access  Private (Admin / Manager)
 */
const getReports = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;

  const dateFilter = {};
  if (startDate || endDate) {
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }
  }

  const saleMatch = { status: { $ne: 'cancelled' } };
  const purchaseMatch = { status: { $ne: 'cancelled' } };
  const txnMatch = { status: 'completed' };

  if (Object.keys(dateFilter).length) {
    saleMatch.saleDate = dateFilter;
    purchaseMatch.purchaseDate = dateFilter;
    txnMatch.transactionDate = dateFilter;
  }

  const [
    salesTotalsAgg,
    purchaseTotalsAgg,
    txnTotalsAgg,
    salesByCategoryAgg,
    topProductsAgg,
    topCustomers,
    paymentMethodAgg,
    monthlyProfitAgg,
    inventoryValuationAgg,
  ] = await Promise.all([
    aggregate([
      { $match: saleMatch },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$totalAmount' },
          collected: { $sum: '$paidAmount' },
          taxCollected: { $sum: '$taxAmount' },
          discountsGiven: { $sum: '$discount' },
          orderCount: { $sum: 1 },
        },
      },
    ]),
    _aggregate([
      { $match: purchaseMatch },
      {
        $group: {
          _id: null,
          totalPurchases: { $sum: '$totalAmount' },
          paidPurchases: { $sum: '$paidAmount' },
          purchaseCount: { $sum: 1 },
        },
      },
    ]),
    __aggregate([
      { $match: txnMatch },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]),
    aggregate([
      { $match: saleMatch },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'productDoc',
        },
      },
      { $unwind: { path: '$productDoc', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'categories',
          localField: 'productDoc.category',
          foreignField: '_id',
          as: 'categoryDoc',
        },
      },
      { $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ['$categoryDoc.name', 'Uncategorized'] },
          revenue: { $sum: '$items.total' },
          unitsSold: { $sum: '$items.quantity' },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    aggregate([
      { $match: saleMatch },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.productName' },
          sku: { $first: '$items.sku' },
          unitsSold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.total' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 8 },
    ]),
    find({ totalOrders: { $gt: 0 } })
      .sort({ totalSpent: -1 })
      .limit(8)
      .select('customerCode name company customerType totalOrders totalSpent'),
    aggregate([
      { $match: saleMatch },
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          amount: { $sum: '$totalAmount' },
        },
      },
      { $sort: { amount: -1 } },
    ]),
    __aggregate([
      { $match: txnMatch },
      {
        $group: {
          _id: {
            year: { $year: '$transactionDate' },
            month: { $month: '$transactionDate' },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    ___aggregate([
      {
        $group: {
          _id: null,
          costValuation: { $sum: { $multiply: ['$stock', '$costPrice'] } },
          retailValuation: { $sum: { $multiply: ['$stock', '$sellingPrice'] } },
          totalUnits: { $sum: '$stock' },
        },
      },
    ]),
  ]);

  const salesSummary = salesTotalsAgg[0] || {
    revenue: 0,
    collected: 0,
    taxCollected: 0,
    discountsGiven: 0,
    orderCount: 0,
  };
  const purchaseSummary = purchaseTotalsAgg[0] || {
    totalPurchases: 0,
    paidPurchases: 0,
    purchaseCount: 0,
  };

  const txnByType = { income: 0, expense: 0, refund: 0, adjustment: 0 };
  for (const t of txnTotalsAgg) {
    txnByType[t._id] = t.total;
  }

  // Group monthly cashflow
  const monthBuckets = new Map();
  for (const row of monthlyProfitAgg) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    if (!monthBuckets.has(key)) {
      monthBuckets.set(key, {
        month: `${MONTH_NAMES[row._id.month - 1]} ${String(row._id.year).slice(-2)}`,
        income: 0,
        expense: 0,
        netProfit: 0,
      });
    }
    const bucket = monthBuckets.get(key);
    if (row._id.type === 'income') bucket.income += row.total;
    if (row._id.type === 'expense' || row._id.type === 'refund') bucket.expense += row.total;
    bucket.netProfit = Math.round((bucket.income - bucket.expense) * 100) / 100;
  }

  const netProfit = Math.round((salesSummary.revenue - purchaseSummary.totalPurchases) * 100) / 100;
  const profitMargin =
    salesSummary.revenue > 0
      ? Math.round((netProfit / salesSummary.revenue) * 10000) / 100
      : 0;

  return success(res, 200, 'Analytics report generated', {
    overview: {
      totalRevenue: Math.round(salesSummary.revenue * 100) / 100,
      totalCollected: Math.round(salesSummary.collected * 100) / 100,
      totalPurchases: Math.round(purchaseSummary.totalPurchases * 100) / 100,
      grossNetEstimate: netProfit,
      profitMarginPercent: profitMargin,
      orderCount: salesSummary.orderCount,
      purchaseCount: purchaseSummary.purchaseCount,
      cashInflow: Math.round(txnByType.income * 100) / 100,
      cashOutflow: Math.round((txnByType.expense + txnByType.refund) * 100) / 100,
      inventoryCostValuation: Math.round((inventoryValuationAgg[0]?.costValuation || 0) * 100) / 100,
      inventoryRetailValuation: Math.round((inventoryValuationAgg[0]?.retailValuation || 0) * 100) / 100,
    },
    salesByCategory: salesByCategoryAgg.map((c) => ({
      name: c._id,
      revenue: Math.round(c.revenue * 100) / 100,
      unitsSold: c.unitsSold,
    })),
    topProducts: topProductsAgg,
    topCustomers,
    paymentMethods: paymentMethodAgg.map((p) => ({
      method: p._id,
      count: p.count,
      amount: Math.round(p.amount * 100) / 100,
    })),
    monthlyCashFlow: Array.from(monthBuckets.values()),
  });
});

export { getReports };
export default { getReports };
