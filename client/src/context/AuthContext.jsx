import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('kenz_user');
    const token = localStorage.getItem('kenz_token');
    if (stored && token) {
      try {
        setUser(JSON.parse(stored));
      } catch {
        localStorage.removeItem('kenz_user');
        localStorage.removeItem('kenz_token');
      }
    }
    setLoading(false);
  }, []);

  const login = (userData, token) => {
    setUser(userData);
    localStorage.setItem('kenz_user', JSON.stringify(userData));
    localStorage.setItem('kenz_token', token);
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('kenz_user');
    localStorage.removeItem('kenz_token');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
