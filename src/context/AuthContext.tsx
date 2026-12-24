import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, setUnauthorizedHandler } from '../services/api';
import type { User } from '../types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    currency?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  updateUserState: (user: User) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const { setTheme } = useTheme();

  const clearSessionState = useCallback(() => {
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local user state even if session is already expired or unreachable
    } finally {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSessionState);
    return () => setUnauthorizedHandler(null);
  }, [clearSessionState]);

  // Restore authenticated session from HttpOnly cookie on initial app boot / refresh
  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      try {
        const res = await api.get<{ user: User }>('/auth/me');
        if (!active) return;
        setUser(res.data.user);
        if (res.data.user.theme === 'dark' || res.data.user.theme === 'light') {
          setTheme(res.data.user.theme);
        }
      } catch {
        if (!active) return;
        setUser(null);
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    };
    void verifySession();
    return () => {
      active = false;
    };
  }, [setTheme]);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      setIsLoading(true);
      try {
        const res = await api.post<{ user: User }>('/auth/login', {
          email,
          password,
        });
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
        const res = await api.post<{ user: User }>('/auth/register', input);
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
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isInitializing,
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
