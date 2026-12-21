import { useEffect, useState, useCallback, useMemo } from 'react';
import { FiEye, FiEdit2, FiTrash2, FiPlus, FiX } from 'react-icons/fi';
import { salesService, customerService } from '../services/businessService';
import { productService } from '../services/productService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { useDebounce } from '../hooks/useDebounce';
import DataTableToolbar from '../components/common/DataTableToolbar';
import Pagination from '../components/common/Pagination';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Loader from '../components/common/Loader';
import StatusBadge from '../components/common/StatusBadge';
import {
  formatCurrency,
  formatDate,
  generateIdempotencyKey,
  extractErrorMessage,
} from '../utils/formatters';

const Sales = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canDelete = hasRole('admin', 'manager');

  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [paymentStatus, setPaymentStatus] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('saleDate');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customer: '',
    items: [{ product: '', quantity: 1, unitPrice: 0 }],
    taxRate: 8,
    discount: 0,
    paidAmount: '',
    paymentMethod: 'card',
    notes: '',
    idempotencyKey: '',
  });
  const [saving, setSaving] = useState(false);

  const [viewSale, setViewSale] = useState(null);
  const [editSale, setEditSale] = useState(null);
  const [editForm, setEditForm] = useState({ paidAmount: 0, paymentMethod: 'card', status: 'completed', notes: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [custRes, prodRes] = await Promise.all([
        customerService.getAll({ limit: 100, status: 'active' }),
        productService.getAll({ limit: 100, status: 'active' }),
      ]);
      setCustomers(custRes.data || []);
      setProducts(prodRes.data || []);
    } catch {
      // Handled when opening modal
    }
  }, []);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  const fetchSales = useCallback(async () => {
    setLoading(true);
    try {
      const res = await salesService.getAll({
        page,
        limit: 10,
        search: debouncedSearch,
        paymentStatus,
        status: statusFilter,
        sortBy,
        sortOrder,
      });
      setSales(res.data || []);
      setMeta(res.meta || null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load sales'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, paymentStatus, statusFilter, sortBy, sortOrder, toast]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const productMap = useMemo(() => new Map(products.map((p) => [p._id, p])), [products]);

  const totals = useMemo(() => {
    const subtotal = form.items.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
      0
    );
    const discount = Math.min(subtotal, Math.max(0, Number(form.discount) || 0));
    const taxable = Math.max(0, subtotal - discount);
    const taxAmount = (taxable * (Number(form.taxRate) || 0)) / 100;
    const total = Math.round((taxable + taxAmount) * 100) / 100;
    return { subtotal, discount, taxAmount, total };
  }, [form]);

  const openCreateModal = () => {
    loadLookups();
    const firstProd = products.find((p) => p.stock > 0) || products[0];
    setForm({
      customer: customers[0]?._id || '',
      items: [
        {
          product: firstProd?._id || '',
          quantity: 1,
          unitPrice: firstProd?.sellingPrice || 0,
        },
      ],
      taxRate: 8,
      discount: 0,
      paidAmount: '',
      paymentMethod: 'card',
      notes: '',
      idempotencyKey: generateIdempotencyKey(),
    });
    setCreateOpen(true);
  };

  const handleItemChange = (idx, field, val) => {
    const updated = [...form.items];
    if (field === 'product') {
      const p = productMap.get(val);
      updated[idx] = {
        product: val,
        quantity: 1,
        unitPrice: p ? p.sellingPrice : 0,
      };
    } else {
      updated[idx] = { ...updated[idx], [field]: val };
    }
    setForm({ ...form, items: updated });
  };

  const addItemRow = () => {
    const firstProd = products.find((p) => p.stock > 0) || products[0];
    setForm({
      ...form,
      items: [
        ...form.items,
        { product: firstProd?._id || '', quantity: 1, unitPrice: firstProd?.sellingPrice || 0 },
      ],
    });
  };

  const removeItemRow = (idx) => {
    if (form.items.length === 1) return;
    setForm({ ...form, items: form.items.filter((_, i) => i !== idx) });
  };

  const handleCreateSale = async (e) => {
    e.preventDefault();
    if (!form.customer) {
      toast.error('Please select a customer');
      return;
    }
    for (const item of form.items) {
      if (!item.product) {
        toast.error('Please select a product for every row');
        return;
      }
      const p = productMap.get(item.product);
      if (p && Number(item.quantity) > p.stock) {
        toast.error(`Insufficient stock for ${p.name}. Available: ${p.stock}`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        customer: form.customer,
        items: form.items.map((i) => ({
          product: i.product,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice),
        })),
        taxRate: Number(form.taxRate) || 0,
        discount: Number(form.discount) || 0,
        paidAmount: form.paidAmount === '' ? totals.total : Number(form.paidAmount),
        paymentMethod: form.paymentMethod,
        notes: form.notes,
        idempotencyKey: form.idempotencyKey,
      };
      await salesService.create(payload);
      toast.success('Sale recorded & inventory updated!');
      setCreateOpen(false);
      fetchSales();
      loadLookups();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to create sale'));
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (sale) => {
    setEditSale(sale);
    setEditForm({
      paidAmount: sale.paidAmount,
      paymentMethod: sale.paymentMethod,
      status: sale.status,
      notes: sale.notes || '',
    });
  };

  const handleUpdateSale = async (e) => {
    e.preventDefault();
    if (!editSale) return;
    setSaving(true);
    try {
      await salesService.update(editSale._id, {
        paidAmount: Number(editForm.paidAmount),
        paymentMethod: editForm.paymentMethod,
        status: editForm.status,
        notes: editForm.notes,
      });
      toast.success('Sale updated successfully');
      setEditSale(null);
      fetchSales();
      loadLookups();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update sale'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSale = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await salesService.remove(deleteTarget._id);
      toast.success('Sale deleted and inventory restored');
      setDeleteTarget(null);
      fetchSales();
      loadLookups();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete sale'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <DataTableToolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search invoice #, customer, or product..."
        filters={[
          {
            key: 'paymentStatus',
            label: 'Payment Status',
            placeholder: 'All Payments',
            value: paymentStatus,
            onChange: (val) => {
              setPaymentStatus(val);
              setPage(1);
            },
            options: [
              { value: 'paid', label: 'Paid' },
              { value: 'partial', label: 'Partial' },
              { value: 'pending', label: 'Pending' },
              { value: 'cancelled', label: 'Cancelled' },
            ],
          },
          {
            key: 'status',
            label: 'Order Status',
            placeholder: 'All Orders',
            value: statusFilter,
            onChange: (val) => {
              setStatusFilter(val);
              setPage(1);
            },
            options: [
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ],
          },
        ]}
        sortOptions={[
          { value: 'saleDate', label: 'Sale Date' },
          { value: 'totalAmount', label: 'Invoice Total' },
          { value: 'invoiceNumber', label: 'Invoice #' },
        ]}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortByChange={setSortBy}
        onSortOrderChange={setSortOrder}
        actionLabel="New Sale Invoice"
        onAction={openCreateModal}
      />

      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
        {loading ? (
          <Loader message="Loading sales..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {sales.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                        No sales records found.
                      </td>
                    </tr>
                  ) : (
                    sales.map((s) => (
                      <tr key={s._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{s.invoiceNumber}</p>
                          <p className="text-[11px] text-slate-400 uppercase">{s.paymentMethod.replace('_', ' ')}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-semibold text-slate-800">{s.customer?.name || '—'}</p>
                          <p className="text-[11px] text-slate-400">{s.customer?.customerCode}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{s.items?.length || 0} item(s)</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(s.totalAmount)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-medium text-slate-700 tabular-nums">
                          {formatCurrency(s.paidAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={s.paymentStatus} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(s.saleDate)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setViewSale(s)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                              title="View Invoice"
                            >
                              <FiEye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openEditModal(s)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                              title="Update Payment / Status"
                            >
                              <FiEdit2 className="w-4 h-4" />
                            </button>
                            {canDelete && (
                              <button
                                onClick={() => setDeleteTarget(s)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete Sale"
                              >
                                <FiTrash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Create Sale Invoice Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Sale Invoice"
        subtitle="Automatically deducts inventory and logs revenue transaction"
        size="xl"
      >
        <form onSubmit={handleCreateSale} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer *</label>
              <select
                required
                value={form.customer}
                onChange={(e) => setForm({ ...form, customer: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="">Select customer</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.customerCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="credit">Credit (Pay Later)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Line Items *</label>
              <button
                type="button"
                onClick={addItemRow}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700"
              >
                <FiPlus className="w-3.5 h-3.5" /> Add Product
              </button>
            </div>

            <div className="space-y-2">
              {form.items.map((item, idx) => {
                const selectedProd = productMap.get(item.product);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <select
                        required
                        value={item.product}
                        onChange={(e) => handleItemChange(idx, 'product', e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="">Select product</option>
                        {products.map((p) => (
                          <option key={p._id} value={p._id} disabled={p.stock <= 0}>
                            {p.name} ({p.sku}) — Stock: {p.stock}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min="1"
                        max={selectedProd?.stock || undefined}
                        required
                        value={item.quantity}
                        onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        placeholder="Qty"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={item.unitPrice}
                        onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        placeholder="Price"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2 text-right text-xs font-bold text-slate-800 tabular-nums">
                      {formatCurrency((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0))}
                    </div>
                    <div className="col-span-1 text-right">
                      <button
                        type="button"
                        onClick={() => removeItemRow(idx)}
                        disabled={form.items.length === 1}
                        className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                      >
                        <FiX className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tax Rate (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Discount ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Paid Amount (blank = full)
              </label>
              <input
                type="number"
                min="0"
                max={totals.total}
                step="0.01"
                placeholder={String(totals.total)}
                value={form.paidAmount}
                onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-300 space-x-4">
              <span>Subtotal: {formatCurrency(totals.subtotal)}</span>
              <span>Discount: -{formatCurrency(totals.discount)}</span>
              <span>Tax: +{formatCurrency(totals.taxAmount)}</span>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Invoice Total</p>
              <p className="text-xl font-bold tabular-nums">{formatCurrency(totals.total)}</p>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl disabled:opacity-50"
            >
              {saving ? 'Processing...' : 'Complete Sale'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Invoice Modal */}
      <Modal
        isOpen={Boolean(viewSale)}
        onClose={() => setViewSale(null)}
        title={`Invoice ${viewSale?.invoiceNumber || ''}`}
        subtitle={`Customer: ${viewSale?.customer?.name || '—'} • ${formatDate(viewSale?.saleDate)}`}
      >
        {viewSale && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl">
              <div>
                <p className="text-xs text-slate-500">Payment Status</p>
                <div className="mt-1">
                  <StatusBadge status={viewSale.paymentStatus} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Paid / Total</p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatCurrency(viewSale.paidAmount)} / {formatCurrency(viewSale.totalAmount)}
                </p>
              </div>
            </div>

            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewSale.items?.map((item, i) => (
                  <tr key={i}>
                    <td className="py-2 font-medium text-slate-800">
                      {item.productName} <span className="text-slate-400">({item.sku})</span>
                    </td>
                    <td className="py-2 text-right tabular-nums">{item.quantity}</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(item.unitPrice)}</td>
                    <td className="py-2 text-right font-semibold tabular-nums">
                      {formatCurrency(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-3 text-xs space-y-1 text-right">
              <p className="text-slate-600">Subtotal: {formatCurrency(viewSale.subtotal)}</p>
              <p className="text-slate-600">Discount: -{formatCurrency(viewSale.discount)}</p>
              <p className="text-slate-600">
                Tax ({viewSale.taxRate}%): {formatCurrency(viewSale.taxAmount)}
              </p>
              <p className="text-base font-bold text-slate-900 pt-1">
                Total: {formatCurrency(viewSale.totalAmount)}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Sale Payment / Cancel Modal */}
      <Modal
        isOpen={Boolean(editSale)}
        onClose={() => setEditSale(null)}
        title={`Update ${editSale?.invoiceNumber || ''}`}
        subtitle={`Total Invoice Amount: ${formatCurrency(editSale?.totalAmount)}`}
        size="sm"
      >
        <form onSubmit={handleUpdateSale} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Order Status</label>
            <select
              value={editForm.status}
              disabled={editSale?.status === 'cancelled'}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white disabled:opacity-60"
            >
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled (Restores Inventory)</option>
            </select>
          </div>
          {editForm.status !== 'cancelled' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Paid Amount ($)</label>
                <input
                  type="number"
                  min="0"
                  max={editSale?.totalAmount}
                  step="0.01"
                  required
                  value={editForm.paidAmount}
                  onChange={(e) => setEditForm({ ...editForm, paidAmount: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={editForm.paymentMethod}
                  onChange={(e) => setEditForm({ ...editForm, paymentMethod: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="credit">Credit</option>
                </select>
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditSale(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteSale}
        loading={deleting}
        title="Delete Sale Record"
        message={`Delete invoice ${deleteTarget?.invoiceNumber}? Active sales will automatically restore product stock and adjust customer totals.`}
        confirmText="Delete Sale"
      />
    </div>
  );
};

export default Sales;
