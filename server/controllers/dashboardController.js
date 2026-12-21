import { aggregate, find } from '../models/Sale.js';
import { aggregate as _aggregate } from '../models/Purchase.js';
import { countDocuments } from '../models/Customer.js';
import { countDocuments as _countDocuments } from '../models/Employee.js';
import { countDocuments as __countDocuments } from '../models/Product.js';
import { find as _find } from '../models/Transaction.js';
import inventoryService from '../services/inventoryService.js';
import { success } from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * @desc    Get live dashboard metrics from MongoDB
 * @route   GET /api/dashboard
 * @access  Private
 */
const getDashboardData = asyncHandler(async (req, res) => {
  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const [
    salesStatsAgg,
    totalCustomers,
    activeEmployees,
    totalEmployees,
    totalProducts,
    lowStockProducts,
    monthlySalesAgg,
    monthlyPurchasesAgg,
    recentTransactions,
    salesByPaymentStatusAgg,
    recentSales,
  ] = await Promise.all([
    aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$totalAmount' },
          totalCollected: { $sum: '$paidAmount' },
          totalSales: { $sum: 1 },
          averageOrderValue: { $avg: '$totalAmount' },
        },
      },
    ]),
    countDocuments(),
    _countDocuments({ status: 'active' }),
    _countDocuments(),
    __countDocuments(),
    inventoryService.getLowStockProducts(),
    aggregate([
      {
        $match: {
          status: { $ne: 'cancelled' },
          saleDate: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: { year: { $year: '$saleDate' }, month: { $month: '$saleDate' } },
          revenue: { $sum: '$totalAmount' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    _aggregate([
      {
        $match: {
          status: { $ne: 'cancelled' },
          purchaseDate: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: { year: { $year: '$purchaseDate' }, month: { $month: '$purchaseDate' } },
          expenses: { $sum: '$totalAmount' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    _find()
      .populate('performedBy', 'name')
      .sort({ transactionDate: -1, createdAt: -1 })
      .limit(8),
    aggregate([
      {
        $group: {
          _id: '$paymentStatus',
          count: { $sum: 1 },
          amount: { $sum: '$totalAmount' },
        },
      },
    ]),
    find({ status: { $ne: 'cancelled' } })
      .populate('customer', 'name customerCode')
      .sort({ saleDate: -1 })
      .limit(5),
  ]);

  const salesStats = salesStatsAgg[0] || {
    totalRevenue: 0,
    totalCollected: 0,
    totalSales: 0,
    averageOrderValue: 0,
  };

  // Build continuous 12-month timeline
  const salesMap = new Map(
    monthlySalesAgg.map((m) => [`${m._id.year}-${m._id.month}`, m])
  );
  const purchaseMap = new Map(
    monthlyPurchasesAgg.map((m) => [`${m._id.year}-${m._id.month}`, m])
  );

  const monthlyRevenueChart = [];
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yr = dt.getFullYear();
    const mo = dt.getMonth() + 1;
    const key = `${yr}-${mo}`;
    const s = salesMap.get(key);
    const p = purchaseMap.get(key);
    monthlyRevenueChart.push({
      month: `${MONTH_NAMES[mo - 1]} ${String(yr).slice(-2)}`,
      revenue: Math.round((s?.revenue || 0) * 100) / 100,
      expenses: Math.round((p?.expenses || 0) * 100) / 100,
      orders: s?.orders || 0,
    });
  }

  const salesSummary = {
    paid: { count: 0, amount: 0 },
    partial: { count: 0, amount: 0 },
    pending: { count: 0, amount: 0 },
    cancelled: { count: 0, amount: 0 },
  };
  for (const row of salesByPaymentStatusAgg) {
    if (salesSummary[row._id]) {
      salesSummary[row._id] = {
        count: row.count,
        amount: Math.round(row.amount * 100) / 100,
      };
    }
  }

  return success(res, 200, 'Dashboard metrics retrieved', {
    kpis: {
      totalRevenue: Math.round(salesStats.totalRevenue * 100) / 100,
      totalCollected: Math.round(salesStats.totalCollected * 100) / 100,
      totalSales: salesStats.totalSales,
      averageOrderValue: Math.round((salesStats.averageOrderValue || 0) * 100) / 100,
      totalCustomers,
      totalEmployees,
      activeEmployees,
      totalProducts,
      lowStockCount: lowStockProducts.length,
    },
    lowStockProducts: lowStockProducts.slice(0, 8),
    monthlyRevenueChart,
    recentTransactions,
    salesSummary,
    recentSales,
  });
});

export { getDashboardData };
export default { getDashboardData };
