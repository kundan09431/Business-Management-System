import api from './api';

export const authService = {
  login: async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    return data.data;
  },
  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return data.data;
  },
  getMe: async () => {
    const { data } = await api.get('/auth/me');
    return data.data;
  },
  getUsers: async () => {
    const { data } = await api.get('/auth/users');
    return data.data;
  },
  updateUserRole: async (id, payload) => {
    const { data } = await api.put(`/auth/users/${id}`, payload);
    return data.data;
  },
};
