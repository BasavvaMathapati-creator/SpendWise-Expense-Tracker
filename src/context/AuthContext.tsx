import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  api,
  setApiAuthToken,
  setUnauthorizedHandler,
} from '../services/api';
import type { User } from '../types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    currency?: string;
  }) => Promise<User>;
  logout: () => void;
  updateUserState: (user: User) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { setTheme } = useTheme();

  const logout = useCallback(() => {
    setApiAuthToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      setIsLoading(true);
      try {
        const res = await api.post<{ token: string; user: User }>('/auth/login', {
          email,
          password,
        });
        setApiAuthToken(res.data.token);
        setUser(res.data.user);
        if (res.data.user.theme === 'dark' || res.data.user.theme === 'light') {
          setTheme(res.data.user.theme);
        }
        return res.data.user;
      } finally {
        setIsLoading(false);
      }
    },
    [setTheme]
  );

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      currency?: string;
    }): Promise<User> => {
      setIsLoading(true);
      try {
        const res = await api.post<{ token: string; user: User }>(
          '/auth/register',
          input
        );
        setApiAuthToken(res.data.token);
        setUser(res.data.user);
        return res.data.user;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const updateUserState = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get<{ user: User }>('/auth/me');
      setUser(res.data.user);
    } catch {
      logout();
    }
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        logout,
        updateUserState,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
