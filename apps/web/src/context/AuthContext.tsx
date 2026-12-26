import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ApiResponse, AuthResponseDTO, UserDTO } from '@birthdaywisher/shared-types';
import { apiClient, tokenStorage } from '../lib/api.ts';

interface AuthContextValue {
  user: UserDTO | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { name: string; email: string; password: string; timezone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: UserDTO | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const res = await apiClient.get<ApiResponse<UserDTO>>('/users/me');
      setUser(res.data.data ?? null);
    } catch {
      tokenStorage.clear();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await apiClient.post<ApiResponse<AuthResponseDTO>>('/auth/login', {
      email,
      password,
    });
    const payload = res.data.data!;
    tokenStorage.setTokens(payload.tokens.accessToken, payload.tokens.refreshToken);
    setUser(payload.user);
  };

  const register = async (input: {
    name: string;
    email: string;
    password: string;
    timezone?: string;
  }) => {
    const res = await apiClient.post<ApiResponse<AuthResponseDTO>>('/auth/register', input);
    const payload = res.data.data!;
    tokenStorage.setTokens(payload.tokens.accessToken, payload.tokens.refreshToken);
    setUser(payload.user);
  };

  const logout = async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await apiClient.post('/auth/logout', { refreshToken });
      }
    } finally {
      tokenStorage.clear();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
