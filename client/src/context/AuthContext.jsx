import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('bms_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('bms_token');
    localStorage.removeItem('bms_user');
    setUser(null);
  }, []);

  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem('bms_token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await authService.getMe();
        setUser(res.user);
        localStorage.setItem('bms_user', JSON.stringify(res.user));
      } catch {
        logout();
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, [logout]);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('bms:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('bms:unauthorized', handleUnauthorized);
  }, [logout]);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    localStorage.setItem('bms_token', data.token);
    localStorage.setItem('bms_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    localStorage.setItem('bms_token', data.token);
    localStorage.setItem('bms_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const hasRole = (...roles) => {
    if (!user) return false;
    return roles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
