import { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { FiTrendingUp, FiDollarSign, FiPieChart, FiLayers, FiFilter } from 'react-icons/fi';
import { reportService } from '../services/businessService';
import { useToast } from '../hooks/useToast';
import StatCard from '../components/dashboard/StatCard';
import Loader from '../components/common/Loader';
import { formatCurrency, formatNumber, extractErrorMessage } from '../utils/formatters';

const PIE_COLORS = ['#0284c7', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#8b5cf6'];

const Reports = () => {
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const data = await reportService.getReports(params);
      setReport(data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to generate analytics report'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, toast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  if (loading && !report) return <Loader message="Compiling business analytics..." />;

  const {
    overview = {},
    salesByCategory = [],
    topProducts = [],
    topCustomers = [],
    paymentMethods = [],
    monthlyCashFlow = [],
  } = report || {};

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Financial &amp; Operational Analytics</h3>
          <p className="text-xs text-slate-500">Filter performance metrics by date range</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">From</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">To</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="mt-4 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={fetchReport}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-xl"
          >
            <FiFilter className="w-3.5 h-3.5" /> Apply
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Sales Revenue"
          value={formatCurrency(overview.totalRevenue)}
          subtitle={`${formatNumber(overview.orderCount)} orders`}
          icon={FiDollarSign}
          accent="emerald"
        />
        <StatCard
          title="Purchase Spend"
          value={formatCurrency(overview.totalPurchases)}
          subtitle={`${formatNumber(overview.purchaseCount)} purchase orders`}
          icon={FiTrendingUp}
          accent="amber"
        />
        <StatCard
          title="Net Spread"
          value={formatCurrency(overview.grossNetEstimate)}
          subtitle={`Margin: ${overview.profitMarginPercent || 0}%`}
          icon={FiPieChart}
          accent={overview.grossNetEstimate >= 0 ? 'sky' : 'rose'}
        />
        <StatCard
          title="Inventory Retail Value"
          value={formatCurrency(overview.inventoryRetailValuation)}
          subtitle={`Cost basis: ${formatCurrency(overview.inventoryCostValuation)}`}
          icon={FiLayers}
          accent="indigo"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Monthly Cash Inflow vs Outflow</h3>
          <p className="text-xs text-slate-500 mb-4">Aggregated completed ledger transactions</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyCashFlow}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="income" name="Cash Inflow" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="Cash Outflow" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Revenue by Category</h3>
          <p className="text-xs text-slate-500 mb-4">Share across product lines</p>
          {salesByCategory.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">
              No category sales data in selected period.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={salesByCategory}
                    dataKey="revenue"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {salesByCategory.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top Products & Top Customers */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Top Selling Products</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3 text-right">Units Sold</th>
                  <th className="px-4 py-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topProducts.map((p, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-slate-800">{p.name}</p>
                      <p className="text-[11px] text-slate-400">{p.sku}</p>
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-medium text-slate-700 tabular-nums">
                      {formatNumber(p.unitsSold)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-bold text-slate-900 tabular-nums">
                      {formatCurrency(p.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Top Customers</h3>
            <div className="flex flex-wrap gap-2">
              {paymentMethods.map((pm) => (
                <span key={pm.method} className="text-[11px] px-2 py-0.5 bg-slate-100 rounded-md text-slate-600 capitalize">
                  {pm.method.replace('_', ' ')}: {pm.count}
                </span>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Segment</th>
                  <th className="px-4 py-3 text-right">Orders</th>
                  <th className="px-4 py-3 text-right">Total Spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topCustomers.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-slate-800">{c.name}</p>
                      <p className="text-[11px] text-slate-400">{c.customerCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-slate-600">{c.customerType}</td>
                    <td className="px-4 py-3 text-right text-xs font-medium text-slate-700 tabular-nums">
                      {formatNumber(c.totalOrders)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-bold text-slate-900 tabular-nums">
                      {formatCurrency(c.totalSpent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reports;
