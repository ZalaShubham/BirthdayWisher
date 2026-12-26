import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ApiResponse, AuthResponseDTO, UserDTO } from '@birthdaywisher/shared-types';
import { mobileApi, secureTokenStorage } from '../lib/api';

interface AuthContextValue {
  user: UserDTO | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { name: string; email: string; password: string; timezone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: UserDTO | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const restoreSession = useCallback(async () => {
    try {
      const token = await secureTokenStorage.getAccessToken();
      if (!token) {
        setUser(null);
        return;
      }
      const res = await mobileApi.get<ApiResponse<UserDTO>>('/users/me');
      setUser(res.data.data ?? null);
    } catch {
      await secureTokenStorage.clear();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const login = async (email: string, password: string) => {
    const res = await mobileApi.post<ApiResponse<AuthResponseDTO>>('/auth/login', {
      email,
      password,
    });
    const payload = res.data.data!;
    await secureTokenStorage.setTokens(payload.tokens.accessToken, payload.tokens.refreshToken);
    setUser(payload.user);
  };

  const register = async (input: {
    name: string;
    email: string;
    password: string;
    timezone?: string;
  }) => {
    const res = await mobileApi.post<ApiResponse<AuthResponseDTO>>('/auth/register', input);
    const payload = res.data.data!;
    await secureTokenStorage.setTokens(payload.tokens.accessToken, payload.tokens.refreshToken);
    setUser(payload.user);
  };

  const logout = async () => {
    const refreshToken = await secureTokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await mobileApi.post('/auth/logout', { refreshToken });
      }
    } finally {
      await secureTokenStorage.clear();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
