import { createContext, useContext, useEffect, useState } from 'react';
import api, { tokenStore } from '../api/mockApi.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tokenStore.get()) return setLoading(false);
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  const authenticate = async (path, payload, remember = true) => {
    const { data } = await api.post(path, payload);
    tokenStore.set(data.token, remember);
    setUser(data.user);
    return data.user;
  };

  const value = {
    user,
    loading,
    login: (p, remember) => authenticate('/auth/login', p, remember),
    signup: (p, remember) => authenticate('/auth/signup', p, remember),
    logout: () => {
      tokenStore.clear();
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
