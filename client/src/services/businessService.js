import api from './api';

export const customerService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/customers', { params });
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/customers', payload);
    return data.data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/customers/${id}`, payload);
    return data.data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/customers/${id}`);
    return data;
  },
};

export const categoryService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/categories', { params });
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/categories', payload);
    return data.data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/categories/${id}`, payload);
    return data.data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/categories/${id}`);
    return data;
  },
};

export const inventoryService = {
  getOverview: async (params = {}) => {
    const { data } = await api.get('/inventory', { params });
    return data;
  },
  getLowStock: async () => {
    const { data } = await api.get('/inventory/low-stock');
    return data.data;
  },
  adjustStock: async (productId, payload) => {
    const { data } = await api.patch(`/inventory/adjust/${productId}`, payload);
    return data.data;
  },
};

export const salesService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/sales', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/sales/${id}`);
    return data.data;
  },
  create: async (payload) => {
    const { data } = await api.post('/sales', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/sales/${id}`, payload);
    return data.data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/sales/${id}`);
    return data;
  },
};

export const purchaseService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/purchases', { params });
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/purchases', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/purchases/${id}`, payload);
    return data.data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/purchases/${id}`);
    return data;
  },
};

export const transactionService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/transactions', { params });
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/transactions', payload);
    return data.data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/transactions/${id}`, payload);
    return data.data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/transactions/${id}`);
    return data;
  },
};

export const dashboardService = {
  getSummary: async () => {
    const { data } = await api.get('/dashboard');
    return data.data;
  },
};

export const reportService = {
  getReports: async (params = {}) => {
    const { data } = await api.get('/reports', { params });
    return data.data;
  },
};
