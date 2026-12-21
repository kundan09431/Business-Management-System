export const formatCurrency = (amount) => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatNumber = (value) => {
  return new Intl.NumberFormat('en-US').format(Number(value) || 0);
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const generateIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `key-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

export const getStatusBadgeClass = (status) => {
  const map = {
    active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    received: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    income: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    partial: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    on_leave: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    adjustment: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    inactive: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    discontinued: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    terminated: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    failed: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    reversed: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    expense: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    refund: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  };
  return map[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
};

export const extractErrorMessage = (error, fallback = 'Something went wrong') => {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.errors?.[0]?.message ||
    error?.message ||
    fallback
  );
};
