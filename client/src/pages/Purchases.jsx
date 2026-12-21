import { useEffect, useState, useCallback, useMemo } from 'react';
import { FiEdit2, FiTrash2, FiPlus, FiX } from 'react-icons/fi';
import { purchaseService } from '../services/businessService';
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

const Purchases = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canEdit = hasRole('admin', 'manager');
  const canDelete = hasRole('admin');

  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [sortBy, setSortBy] = useState('purchaseDate');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    supplierName: '',
    supplierEmail: '',
    supplierPhone: '',
    items: [{ product: '', quantity: 1, unitCost: 0 }],
    taxRate: 5,
    shippingCost: 0,
    paidAmount: '',
    paymentMethod: 'bank_transfer',
    status: 'received',
    notes: '',
    idempotencyKey: '',
  });
  const [saving, setSaving] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ status: 'received', paidAmount: 0, paymentMethod: 'bank_transfer', notes: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    productService
      .getAll({ limit: 100 })
      .then((res) => setProducts(res.data || []))
      .catch(() => {});
  }, []);

  const fetchPurchases = useCallback(async () => {
    setLoading(true);
    try {
      const res = await purchaseService.getAll({
        page,
        limit: 10,
        search: debouncedSearch,
        status: statusFilter,
        paymentStatus,
        sortBy,
        sortOrder,
      });
      setPurchases(res.data || []);
      setMeta(res.meta || null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load purchases'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, paymentStatus, sortBy, sortOrder, toast]);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  const productMap = useMemo(() => new Map(products.map((p) => [p._id, p])), [products]);

  const totals = useMemo(() => {
    const subtotal = form.items.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
      0
    );
    const taxAmount = (subtotal * (Number(form.taxRate) || 0)) / 100;
    const shipping = Math.max(0, Number(form.shippingCost) || 0);
    const total = Math.round((subtotal + taxAmount + shipping) * 100) / 100;
    return { subtotal, taxAmount, shipping, total };
  }, [form]);

  const openCreate = () => {
    const first = products[0];
    setForm({
      supplierName: first?.supplier || '',
      supplierEmail: '',
      supplierPhone: '',
      items: [{ product: first?._id || '', quantity: 5, unitCost: first?.costPrice || 0 }],
      taxRate: 5,
      shippingCost: 0,
      paidAmount: '',
      paymentMethod: 'bank_transfer',
      status: 'received',
      notes: '',
      idempotencyKey: generateIdempotencyKey(),
    });
    setCreateOpen(true);
  };

  const handleItemChange = (idx, field, val) => {
    const updated = [...form.items];
    if (field === 'product') {
      const p = productMap.get(val);
      updated[idx] = { product: val, quantity: 5, unitCost: p ? p.costPrice : 0 };
    } else {
      updated[idx] = { ...updated[idx], [field]: val };
    }
    setForm({ ...form, items: updated });
  };

  const handleCreatePurchase = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        items: form.items.map((i) => ({
          product: i.product,
          quantity: Number(i.quantity),
          unitCost: Number(i.unitCost),
        })),
        taxRate: Number(form.taxRate) || 0,
        shippingCost: Number(form.shippingCost) || 0,
        paidAmount: form.paidAmount === '' ? totals.total : Number(form.paidAmount),
      };
      await purchaseService.create(payload);
      toast.success('Purchase order recorded!');
      setCreateOpen(false);
      fetchPurchases();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to record purchase'));
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (po) => {
    setEditTarget(po);
    setEditForm({
      status: po.status,
      paidAmount: po.paidAmount,
      paymentMethod: po.paymentMethod,
      notes: po.notes || '',
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await purchaseService.update(editTarget._id, {
        status: editForm.status,
        paidAmount: Number(editForm.paidAmount),
        paymentMethod: editForm.paymentMethod,
        notes: editForm.notes,
      });
      toast.success('Purchase order updated');
      setEditTarget(null);
      fetchPurchases();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update purchase'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await purchaseService.remove(deleteTarget._id);
      toast.success('Purchase order deleted');
      setDeleteTarget(null);
      fetchPurchases();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete purchase'));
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
        searchPlaceholder="Search PO #, supplier, product..."
        filters={[
          {
            key: 'status',
            label: 'Status',
            placeholder: 'All PO Statuses',
            value: statusFilter,
            onChange: (val) => {
              setStatusFilter(val);
              setPage(1);
            },
            options: [
              { value: 'received', label: 'Received' },
              { value: 'pending', label: 'Pending' },
              { value: 'cancelled', label: 'Cancelled' },
            ],
          },
          {
            key: 'paymentStatus',
            label: 'Payment',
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
            ],
          },
        ]}
        sortOptions={[
          { value: 'purchaseDate', label: 'Purchase Date' },
          { value: 'totalAmount', label: 'Total Amount' },
        ]}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortByChange={setSortBy}
        onSortOrderChange={setSortOrder}
        actionLabel="New Purchase Order"
        onAction={openCreate}
        canAction={canEdit}
      />

      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
        {loading ? (
          <Loader message="Loading purchase orders..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <th className="px-4 py-3">PO Number</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3">Order Status</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Date</th>
                    {(canEdit || canDelete) && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {purchases.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                        No purchase orders found.
                      </td>
                    </tr>
                  ) : (
                    purchases.map((po) => (
                      <tr key={po._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">{po.purchaseNumber}</td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-semibold text-slate-800">{po.supplierName}</p>
                          <p className="text-[11px] text-slate-400">{po.supplierEmail || po.supplierPhone || '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{po.items?.length || 0} item(s)</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(po.totalAmount)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-slate-700 tabular-nums">
                          {formatCurrency(po.paidAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={po.status} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={po.paymentStatus} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(po.purchaseDate)}</td>
                        {(canEdit || canDelete) && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {canEdit && (
                                <button
                                  onClick={() => openEdit(po)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                                >
                                  <FiEdit2 className="w-4 h-4" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  onClick={() => setDeleteTarget(po)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                                >
                                  <FiTrash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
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

      {/* Create Purchase Order Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Purchase Order"
        subtitle="Received orders automatically increment product inventory"
        size="xl"
      >
        <form onSubmit={handleCreatePurchase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier Name *</label>
              <input
                type="text"
                required
                value={form.supplierName}
                onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier Email</label>
              <input
                type="email"
                value={form.supplierEmail}
                onChange={(e) => setForm({ ...form, supplierEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Order Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="received">Received (Adds Stock Now)</option>
                <option value="pending">Pending Delivery</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Purchase Items *</label>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [
                      ...form.items,
                      { product: products[0]?._id || '', quantity: 5, unitCost: products[0]?.costPrice || 0 },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600"
              >
                <FiPlus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>

            {form.items.map((item, idx) => (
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
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="1"
                    required
                    value={item.quantity}
                    onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={item.unitCost}
                    onChange={(e) => handleItemChange(idx, 'unitCost', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div className="col-span-3 sm:col-span-2 text-right text-xs font-bold text-slate-800 tabular-nums">
                  {formatCurrency((Number(item.quantity) || 0) * (Number(item.unitCost) || 0))}
                </div>
                <div className="col-span-1 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      form.items.length > 1 &&
                      setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })
                    }
                    disabled={form.items.length === 1}
                    className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                  >
                    <FiX className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shipping ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.shippingCost}
                onChange={(e) => setForm({ ...form, shippingCost: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Paid Amount</label>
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="cash">Cash</option>
                <option value="credit">Credit</option>
              </select>
            </div>
          </div>

          <div className="bg-slate-900 text-white rounded-xl p-4 flex items-center justify-between">
            <span className="text-xs text-slate-300">
              Subtotal: {formatCurrency(totals.subtotal)} &bull; Tax: {formatCurrency(totals.taxAmount)} &bull; Shipping:{' '}
              {formatCurrency(totals.shipping)}
            </span>
            <span className="text-lg font-bold tabular-nums">{formatCurrency(totals.total)}</span>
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
              {saving ? 'Saving...' : 'Create Purchase Order'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Update ${editTarget?.purchaseNumber || ''}`}
        size="sm"
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Order Status</label>
            <select
              value={editForm.status}
              disabled={editTarget?.status === 'cancelled'}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
            >
              <option value="pending">Pending</option>
              <option value="received">Received (Adds Stock)</option>
              <option value="cancelled">Cancelled (Reverts Stock)</option>
            </select>
          </div>
          {editForm.status !== 'cancelled' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Paid Amount ($)</label>
              <input
                type="number"
                min="0"
                max={editTarget?.totalAmount}
                step="0.01"
                value={editForm.paidAmount}
                onChange={(e) => setEditForm({ ...editForm, paidAmount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
          )}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-sky-600 rounded-xl"
            >
              {saving ? 'Updating...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Purchase Order"
        message={`Delete ${deleteTarget?.purchaseNumber}? If received, stock quantities will be deducted accordingly.`}
        confirmText="Delete"
      />
    </div>
  );
};

export default Purchases;
