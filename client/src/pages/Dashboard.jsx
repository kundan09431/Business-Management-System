import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiDollarSign,
  FiShoppingBag,
  FiUserCheck,
  FiUsers,
  FiPackage,
  FiAlertTriangle,
  FiArrowRight,
  FiRefreshCw,
} from 'react-icons/fi';
import { dashboardService } from '../services/businessService';
import StatCard from '../components/dashboard/StatCard';
import SalesChart from '../components/dashboard/SalesChart';
import Loader from '../components/common/Loader';
import StatusBadge from '../components/common/StatusBadge';
import {
  formatCurrency,
  formatNumber,
  formatDate,
  extractErrorMessage,
} from '../utils/formatters';

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardService.getSummary();
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard metrics'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <Loader message="Loading real-time dashboard metrics..." />;

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center">
        <p className="text-sm font-semibold text-rose-700">{error}</p>
        <button
          onClick={loadDashboard}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-sky-600 text-white text-sm font-medium rounded-xl hover:bg-sky-700"
        >
          <FiRefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  const {
    kpis,
    lowStockProducts = [],
    monthlyRevenueChart = [],
    recentTransactions = [],
    salesSummary = {},
  } = data || {};

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          title="Total Revenue"
          value={formatCurrency(kpis?.totalRevenue)}
          subtitle={`Collected: ${formatCurrency(kpis?.totalCollected)}`}
          icon={FiDollarSign}
          accent="emerald"
        />
        <StatCard
          title="Total Sales"
          value={formatNumber(kpis?.totalSales)}
          subtitle={`Avg. Order: ${formatCurrency(kpis?.averageOrderValue)}`}
          icon={FiShoppingBag}
          accent="sky"
        />
        <StatCard
          title="Total Customers"
          value={formatNumber(kpis?.totalCustomers)}
          subtitle="Registered client accounts"
          icon={FiUserCheck}
          accent="indigo"
        />
        <StatCard
          title="Total Employees"
          value={formatNumber(kpis?.totalEmployees)}
          subtitle={`${formatNumber(kpis?.activeEmployees)} currently active`}
          icon={FiUsers}
          accent="slate"
        />
        <StatCard
          title="Total Products"
          value={formatNumber(kpis?.totalProducts)}
          subtitle="Active catalog SKUs"
          icon={FiPackage}
          accent="sky"
        />
        <StatCard
          title="Low-Stock Products"
          value={formatNumber(kpis?.lowStockCount)}
          subtitle="Items at or below reorder level"
          icon={FiAlertTriangle}
          accent={kpis?.lowStockCount > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {/* Chart + Sales Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <SalesChart data={monthlyRevenueChart} />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Sales Summary</h3>
            <p className="text-xs text-slate-500">Breakdown by payment settlement status</p>

            <div className="mt-5 space-y-3">
              {[
                { key: 'paid', label: 'Paid Invoices', color: 'bg-emerald-500' },
                { key: 'partial', label: 'Partial Payments', color: 'bg-amber-500' },
                { key: 'pending', label: 'Pending Receivables', color: 'bg-sky-500' },
                { key: 'cancelled', label: 'Cancelled Orders', color: 'bg-rose-500' },
              ].map((item) => {
                const stat = salesSummary[item.key] || { count: 0, amount: 0 };
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{item.label}</p>
                        <p className="text-[11px] text-slate-500">{stat.count} orders</p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(stat.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <Link
            to="/sales"
            className="mt-5 inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
          >
            Manage All Sales <FiArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Low Stock Products + Recent Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Low-Stock Alerts</h3>
              <p className="text-xs text-slate-500">Products needing immediate restock</p>
            </div>
            <Link to="/inventory" className="text-xs font-semibold text-sky-600 hover:text-sky-700">
              Restock Now &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3 text-right">Min</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {lowStockProducts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                      All products are well stocked!
                    </td>
                  </tr>
                ) : (
                  lowStockProducts.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800 text-xs">{p.name}</p>
                        <p className="text-[11px] text-slate-400">{p.sku}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{p.category?.name || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${
                            p.stock === 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {p.stock} {p.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500 tabular-nums">
                        {p.minStockLevel}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Transactions</h3>
              <p className="text-xs text-slate-500">Latest ledger activity</p>
            </div>
            <Link to="/transactions" className="text-xs font-semibold text-sky-600 hover:text-sky-700">
              Full Ledger &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-4 py-3">Transaction</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                      No transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((t) => (
                    <tr key={t._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-800 truncate max-w-[200px]">
                          {t.description}
                        </p>
                        <p className="text-[11px] text-slate-400">{t.transactionId}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={t.type} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDate(t.transactionDate)}</td>
                      <td
                        className={`px-4 py-3 text-right text-xs font-bold tabular-nums ${
                          t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {t.type === 'income' ? '+' : '-'}
                        {formatCurrency(t.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
