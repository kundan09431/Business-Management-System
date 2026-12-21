import { useEffect, useState, useCallback } from 'react';
import { FiPackage, FiLayers, FiDollarSign, FiAlertTriangle, FiSliders } from 'react-icons/fi';
import { inventoryService, categoryService } from '../services/businessService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { useDebounce } from '../hooks/useDebounce';
import StatCard from '../components/dashboard/StatCard';
import DataTableToolbar from '../components/common/DataTableToolbar';
import Pagination from '../components/common/Pagination';
import Modal from '../components/common/Modal';
import Loader from '../components/common/Loader';
import { formatCurrency, formatNumber, extractErrorMessage } from '../utils/formatters';

const Inventory = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canAdjust = hasRole('admin', 'manager');

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({});
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockState, setStockState] = useState('');
  const [sortBy, setSortBy] = useState('stock');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ mode: 'delta', value: '0', minStockLevel: '10' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    categoryService
      .getAll({ limit: 100 })
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inventoryService.getOverview({
        page,
        limit: 10,
        search: debouncedSearch,
        category: categoryFilter,
        stockState,
        sortBy,
        sortOrder,
      });
      setItems(res.data?.items || []);
      setSummary(res.data?.summary || {});
      setMeta(res.meta || null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load inventory'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, categoryFilter, stockState, sortBy, sortOrder, toast]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const openAdjust = (item) => {
    setAdjustTarget(item);
    setAdjustForm({
      mode: 'delta',
      value: '0',
      minStockLevel: String(item.minStockLevel ?? 10),
    });
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    try {
      const payload = { minStockLevel: Number(adjustForm.minStockLevel) };
      if (adjustForm.mode === 'delta') {
        payload.quantityChange = Number(adjustForm.value);
      } else {
        payload.newStock = Number(adjustForm.value);
      }
      await inventoryService.adjustStock(adjustTarget._id, payload);
      toast.success(`Stock updated for ${adjustTarget.name}`);
      setAdjustTarget(null);
      fetchInventory();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to adjust stock'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total SKUs"
          value={formatNumber(summary.totalSkus)}
          icon={FiPackage}
          accent="sky"
        />
        <StatCard
          title="Total Units on Hand"
          value={formatNumber(summary.totalUnits)}
          icon={FiLayers}
          accent="indigo"
        />
        <StatCard
          title="Inventory Cost Value"
          value={formatCurrency(summary.totalInventoryValue)}
          subtitle={`Retail: ${formatCurrency(summary.totalRetailValue)}`}
          icon={FiDollarSign}
          accent="emerald"
        />
        <StatCard
          title="Stock Alerts"
          value={formatNumber(summary.lowStockCount)}
          subtitle={`${formatNumber(summary.outOfStockCount)} out of stock`}
          icon={FiAlertTriangle}
          accent={summary.lowStockCount > 0 ? 'rose' : 'emerald'}
        />
      </div>

      <DataTableToolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search inventory by SKU, name, supplier..."
        filters={[
          {
            key: 'stockState',
            label: 'Stock State',
            placeholder: 'All Stock Levels',
            value: stockState,
            onChange: (val) => {
              setStockState(val);
              setPage(1);
            },
            options: [
              { value: 'out', label: 'Out of Stock (0)' },
              { value: 'low', label: 'Low Stock' },
              { value: 'healthy', label: 'Healthy Stock' },
            ],
          },
          {
            key: 'category',
            label: 'Category',
            placeholder: 'All Categories',
            value: categoryFilter,
            onChange: (val) => {
              setCategoryFilter(val);
              setPage(1);
            },
            options: categories.map((c) => ({ value: c._id, label: c.name })),
          },
        ]}
        sortOptions={[
          { value: 'stock', label: 'Stock Qty' },
          { value: 'name', label: 'Product Name' },
          { value: 'sellingPrice', label: 'Price' },
        ]}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortByChange={setSortBy}
        onSortOrderChange={setSortOrder}
      />

      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
        {loading ? (
          <Loader message="Loading inventory..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Stock Level</th>
                    <th className="px-4 py-3 text-right">Min Threshold</th>
                    <th className="px-4 py-3 text-right">Stock Value (Cost)</th>
                    <th className="px-4 py-3">Health</th>
                    {canAdjust && <th className="px-4 py-3 text-right">Adjust</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                        No inventory items found.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => {
                      const isOut = item.stock === 0;
                      const isLow = item.stock > 0 && item.stock <= item.minStockLevel;
                      return (
                        <tr key={item._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{item.name}</p>
                            <p className="text-xs text-slate-400">{item.sku}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{item.category?.name || '—'}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                            {item.stock} {item.unit}
                          </td>
                          <td className="px-4 py-3 text-right text-xs text-slate-500 tabular-nums">
                            {item.minStockLevel} {item.unit}
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-semibold text-slate-800 tabular-nums">
                            {formatCurrency(item.stock * item.costPrice)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                isOut
                                  ? 'bg-rose-100 text-rose-700'
                                  : isLow
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'Healthy'}
                            </span>
                          </td>
                          {canAdjust && (
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => openAdjust(item)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100"
                              >
                                <FiSliders className="w-3.5 h-3.5" />
                                Adjust
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Stock Level"
        subtitle={adjustTarget ? `${adjustTarget.name} (${adjustTarget.sku}) — Current: ${adjustTarget.stock}` : ''}
        size="sm"
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Adjustment Mode</label>
            <select
              value={adjustForm.mode}
              onChange={(e) =>
                setAdjustForm({
                  ...adjustForm,
                  mode: e.target.value,
                  value: e.target.value === 'set' ? String(adjustTarget?.stock ?? 0) : '0',
                })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
            >
              <option value="delta">Add / Subtract Quantity (+/-)</option>
              <option value="set">Set Exact Stock Count</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {adjustForm.mode === 'delta' ? 'Quantity Change (e.g. +10 or -2)' : 'New Stock Quantity'}
            </label>
            <input
              type="number"
              required
              min={adjustForm.mode === 'set' ? '0' : undefined}
              value={adjustForm.value}
              onChange={(e) => setAdjustForm({ ...adjustForm, value: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Min Alert Threshold</label>
            <input
              type="number"
              min="0"
              required
              value={adjustForm.minStockLevel}
              onChange={(e) => setAdjustForm({ ...adjustForm, minStockLevel: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Save Adjustment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Inventory;
