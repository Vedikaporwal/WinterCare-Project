import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.me().then((r) => setUser(r.user)).catch(() => tokenStore.clear()).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('wintercare:logout', onLogout);
    return () => window.removeEventListener('wintercare:logout', onLogout);
  }, []);

  const finish = useCallback(({ token, user: u }) => { tokenStore.set(token); setUser(u); return u; }, []);
  const value = useMemo(() => ({
    user, loading, setUser,
    login: async (creds) => finish(await api.login(creds)),
    register: async (data) => finish(await api.register(data)),
    logout: () => { tokenStore.clear(); setUser(null); },
  }), [user, loading, finish]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
