import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, getStoredToken, setStoredSessionId, setStoredToken } from '../api';
import type { Diet, MetaInfo, UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  meta: MetaInfo | null;
  authChecked: boolean;
  tokens: Array<{ prefix: string; label: string; createdAt: string; revokedAt: string | null }>;
  refreshMe: () => Promise<void>;
  login: (email: string, password: string, remember?: boolean) => Promise<UserProfile>;
  googleLogin: (
    credential: string,
    options?: { city?: string; diet?: Diet; allergens?: string[]; budget?: number; remember?: boolean },
  ) => Promise<{ user: UserProfile; isNewUser: boolean }>;
  signup: (
    payload: {
      email: string;
      password: string;
      name: string;
      city: string;
      diet: Diet;
      allergens: string[];
      budget: number;
      address?: string;
    },
    remember?: boolean,
  ) => Promise<UserProfile>;
  demoLogin: (payload: {
    diet: Diet;
    allergens: string[];
    city: string;
    budget: number;
    name?: string;
  }) => Promise<UserProfile>;
  updateProfile: (
    patch: Partial<Pick<UserProfile, 'name' | 'address' | 'city' | 'diet' | 'allergens' | 'budget'>>,
  ) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [meta, setMeta] = useState<MetaInfo | null>(null);
  const [tokens, setTokens] = useState<
    Array<{ prefix: string; label: string; createdAt: string; revokedAt: string | null }>
  >([]);
  const [authChecked, setAuthChecked] = useState(false);

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setTokens([]);
      return;
    }
    try {
      const res = await api.me();
      setUser(res.user);
      setTokens(res.tokens ?? []);
    } catch {
      setStoredToken(null);
      setUser(null);
      setTokens([]);
    }
  }, []);

  useEffect(() => {
    api.meta().then(setMeta).catch(() => {});
    const token = getStoredToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    api
      .me()
      .then((res) => {
        setUser(res.user);
        setTokens(res.tokens ?? []);
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const login = useCallback(async (email: string, password: string, remember = false) => {
    const res = await api.login(email, password);
    setStoredToken(res.token, remember);
    setStoredSessionId(null);
    setUser(res.user);
    return res.user;
  }, []);

  const googleLogin = useCallback(
    async (
      credential: string,
      options?: { city?: string; diet?: Diet; allergens?: string[]; budget?: number; remember?: boolean },
    ) => {
      const res = await api.googleLogin({
        credential,
        city: options?.city,
        diet: options?.diet,
        allergens: options?.allergens,
        budget: options?.budget,
      });
      setStoredToken(res.token, options?.remember ?? true);
      setStoredSessionId(null);
      setUser(res.user);
      return { user: res.user, isNewUser: res.isNewUser };
    },
    [],
  );

  const signup = useCallback(
    async (
      payload: {
        email: string;
        password: string;
        name: string;
        city: string;
        diet: Diet;
        allergens: string[];
        budget: number;
        address?: string;
        referralCode?: string;
      },
      remember = true,
    ) => {
      const res = await api.signup(payload);
      setStoredToken(res.token, remember);
      setStoredSessionId(null);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const demoLogin = useCallback(
    async (payload: { diet: Diet; allergens: string[]; city: string; budget: number; name?: string }) => {
      const res = await api.demoProfile(payload);
      setStoredToken(res.token, false);
      setStoredSessionId(null);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const updateProfile = useCallback(
    async (patch: Partial<Pick<UserProfile, 'name' | 'address' | 'city' | 'diet' | 'allergens' | 'budget'>>) => {
      const res = await api.updateProfile(patch);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors during logout
    }
    setStoredToken(null);
    setStoredSessionId(null);
    setUser(null);
    setTokens([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        meta,
        authChecked,
        tokens,
        refreshMe,
        login,
        googleLogin,
        signup,
        demoLogin,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
