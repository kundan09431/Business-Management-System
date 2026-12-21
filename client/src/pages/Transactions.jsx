import { useEffect, useState, useCallback } from 'react';
import { FiArrowDownLeft, FiArrowUpRight, FiDollarSign, FiEdit2, FiTrash2 } from 'react-icons/fi';
import { transactionService } from '../services/businessService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { useDebounce } from '../hooks/useDebounce';
import StatCard from '../components/dashboard/StatCard';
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

const INITIAL_FORM = {
  type: 'expense',
  category: 'utilities',
  amount: '',
  paymentMethod: 'bank_transfer',
  status: 'completed',
  description: '',
  transactionDate: new Date().toISOString().slice(0, 10),
};

const Transactions = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canEdit = hasRole('admin', 'manager');
  const canDelete = hasRole('admin');

  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({ income: 0, expense: 0, refund: 0, netCashFlow: 0 });
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('transactionDate');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await transactionService.getAll({
        page,
        limit: 10,
        search: debouncedSearch,
        type: typeFilter,
        status: statusFilter,
        sortBy,
        sortOrder,
      });
      setTransactions(res.data?.transactions || []);
      setSummary(res.data?.summary || { income: 0, expense: 0, refund: 0, netCashFlow: 0 });
      setMeta(res.meta || null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load transactions'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, typeFilter, statusFilter, sortBy, sortOrder, toast]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const openCreate = () => {
    setEditingItem(null);
    setForm({ ...INITIAL_FORM, idempotencyKey: generateIdempotencyKey() });
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditingItem(t);
    setForm({
      type: t.type,
      category: t.category,
      amount: t.amount,
      paymentMethod: t.paymentMethod,
      status: t.status,
      description: t.description,
      transactionDate: t.transactionDate ? t.transactionDate.slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, amount: Number(form.amount) };
      if (editingItem) {
        await transactionService.update(editingItem._id, payload);
        toast.success('Transaction updated');
      } else {
        await transactionService.create(payload);
        toast.success('Transaction recorded');
      }
      setModalOpen(false);
      fetchTransactions();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save transaction'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await transactionService.remove(deleteTarget._id);
      toast.success('Transaction deleted');
      setDeleteTarget(null);
      fetchTransactions();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete transaction'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Income"
          value={formatCurrency(summary.income)}
          icon={FiArrowDownLeft}
          accent="emerald"
        />
        <StatCard
          title="Total Expenses & Refunds"
          value={formatCurrency((summary.expense || 0) + (summary.refund || 0))}
          icon={FiArrowUpRight}
          accent="rose"
        />
        <StatCard
          title="Net Cash Flow"
          value={formatCurrency(summary.netCashFlow)}
          icon={FiDollarSign}
          accent={summary.netCashFlow >= 0 ? 'sky' : 'amber'}
        />
      </div>

      <DataTableToolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search transaction ID, reference, description..."
        filters={[
          {
            key: 'type',
            label: 'Type',
            placeholder: 'All Types',
            value: typeFilter,
            onChange: (val) => {
              setTypeFilter(val);
              setPage(1);
            },
            options: [
              { value: 'income', label: 'Income' },
              { value: 'expense', label: 'Expense' },
              { value: 'refund', label: 'Refund' },
              { value: 'adjustment', label: 'Adjustment' },
            ],
          },
          {
            key: 'status',
            label: 'Status',
            placeholder: 'All Statuses',
            value: statusFilter,
            onChange: (val) => {
              setStatusFilter(val);
              setPage(1);
            },
            options: [
              { value: 'completed', label: 'Completed' },
              { value: 'pending', label: 'Pending' },
              { value: 'reversed', label: 'Reversed' },
            ],
          },
        ]}
        sortOptions={[
          { value: 'transactionDate', label: 'Date' },
          { value: 'amount', label: 'Amount' },
        ]}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortByChange={setSortBy}
        onSortOrderChange={setSortOrder}
        actionLabel="Record Transaction"
        onAction={openCreate}
        canAction={canEdit}
      />

      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
        {loading ? (
          <Loader message="Loading transaction ledger..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <th className="px-4 py-3">Transaction ID</th>
                    <th className="px-4 py-3">Description &amp; Ref</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                    {(canEdit || canDelete) && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                        No transactions found.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((t) => (
                      <tr key={t._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                          {t.transactionId}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-medium text-slate-800">{t.description}</p>
                          <p className="text-[11px] text-slate-400">
                            {t.referenceType} {t.referenceNumber ? `• ${t.referenceNumber}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs capitalize text-slate-600">{t.category}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={t.type} />
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-bold tabular-nums ${
                            t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {t.type === 'income' ? '+' : '-'}
                          {formatCurrency(t.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(t.transactionDate)}</td>
                        {(canEdit || canDelete) && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {canEdit && (
                                <button
                                  onClick={() => openEdit(t)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                                >
                                  <FiEdit2 className="w-4 h-4" />
                                </button>
                              )}
                              {canDelete && t.referenceType === 'Manual' && (
                                <button
                                  onClick={() => setDeleteTarget(t)}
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

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Transaction' : 'Record Manual Transaction'}
        subtitle={
          editingItem && editingItem.referenceType !== 'Manual'
            ? `Linked to ${editingItem.referenceType} (${editingItem.referenceNumber}) — amount & type are locked`
            : 'Record operating expenses, payroll, rent, or miscellaneous income'
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
              <select
                value={form.type}
                disabled={Boolean(editingItem && editingItem.referenceType !== 'Manual')}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white disabled:opacity-60"
              >
                <option value="income">Income</option>
                <option value="expense">Expense</option>
                <option value="refund">Refund</option>
                <option value="adjustment">Adjustment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="utilities">Utilities</option>
                <option value="rent">Rent</option>
                <option value="salary">Salary</option>
                <option value="marketing">Marketing</option>
                <option value="maintenance">Maintenance</option>
                <option value="sale">Sale</option>
                <option value="purchase">Purchase</option>
                <option value="refund">Refund</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount ($) *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                disabled={Boolean(editingItem && editingItem.referenceType !== 'Manual')}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl disabled:opacity-60"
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
                <option value="upi">UPI</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="completed">Completed</option>
                <option value="pending">Pending</option>
                <option value="reversed">Reversed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={form.transactionDate}
                onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
            <input
              type="text"
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-sky-600 rounded-xl disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingItem ? 'Update' : 'Record'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Transaction"
        message={`Delete transaction ${deleteTarget?.transactionId}?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default Transactions;
