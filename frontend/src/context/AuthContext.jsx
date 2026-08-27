import React, { createContext, useContext, useState, useEffect } from 'react';
import { loginApi, registerApi, getMeApi } from '../api/endpoints';

const AuthContext = createContext();

export const DEMO_CREDENTIALS = {
  FARMER: { email: 'farmer@farmdirect.in', password: 'password123', label: '👨‍🌾 Farmer Demo (Ravi Kumar - Trichy)', role: 'FARMER' },
  BUYER: { email: 'buyer@farmdirect.in', password: 'password123', label: '🛒 Customer Demo (Priya Sundaram - Chennai)', role: 'BUYER' },
  CUSTOMER: { email: 'buyer@farmdirect.in', password: 'password123', label: '🛒 Customer Demo (Priya Sundaram - Chennai)', role: 'BUYER' },
  FPO: { email: 'fpo@farmdirect.in', password: 'password123', label: '🏢 FPO Demo (Trichy Farmers Producer Co.)', role: 'FPO' },
  LOGISTICS: { email: 'logistics@farmdirect.in', password: 'password123', label: '🚚 Logistics Demo (Murugan Transport)', role: 'LOGISTICS' },
  ADMIN: { email: 'admin@farmdirect.in', password: 'password123', label: '👑 Admin Demo (Dr. S. Ramanathan)', role: 'ADMIN' },
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('farmdirect_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCurrentUser = async () => {
      const storedToken = localStorage.getItem('farmdirect_token');
      if (storedToken) {
        try {
          const res = await getMeApi();
          if (res?.user) {
            setUser(res.user);
          } else {
            logout();
          }
        } catch (err) {
          console.error('Session restore failed:', err);
          logout();
        }
      }
      setLoading(false);
    };

    fetchCurrentUser();
  }, []);

  const login = async (email, password) => {
    const res = await loginApi(email, password);
    if (res?.token && res?.user) {
      localStorage.setItem('farmdirect_token', res.token);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    throw new Error(res?.message || 'Login failed');
  };

  const register = async (userData) => {
    const res = await registerApi(userData);
    if (res?.token && res?.user) {
      localStorage.setItem('farmdirect_token', res.token);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    throw new Error(res?.message || 'Registration failed');
  };

  const loginAsDemo = async (roleKey) => {
    const cred = DEMO_CREDENTIALS[roleKey];
    if (!cred) throw new Error(`Invalid role key ${roleKey}`);
    return await login(cred.email, cred.password);
  };

  const logout = () => {
    localStorage.removeItem('farmdirect_token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        loginAsDemo,
        logout,
        isAuthenticated: !!user,
        role: user?.role === 'BUYER' ? 'CUSTOMER' : user?.role,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
