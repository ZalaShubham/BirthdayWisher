import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import type { ApiResponse, AuthResponseDTO } from '@birthdaywisher/shared-types';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000/api/v1';

const ACCESS_KEY = 'bw_access_token';
const REFRESH_KEY = 'bw_refresh_token';

export const secureTokenStorage = {
  getAccessToken: () => SecureStore.getItemAsync(ACCESS_KEY),
  getRefreshToken: () => SecureStore.getItemAsync(REFRESH_KEY),
  setTokens: async (accessToken: string, refreshToken: string) => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
    ]);
  },
  clear: async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
    ]);
  },
};

export const mobileApi = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

mobileApi.interceptors.request.use(async (config) => {
  const token = await secureTokenStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

mobileApi.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !String(original.url).includes('/auth/refresh') &&
      !String(original.url).includes('/auth/login')
    ) {
      original._retry = true;
      const refreshToken = await secureTokenStorage.getRefreshToken();
      if (!refreshToken) {
        await secureTokenStorage.clear();
        return Promise.reject(error);
      }
      try {
        const res = await axios.post<ApiResponse<AuthResponseDTO>>(
          `${API_BASE_URL}/auth/refresh`,
          { refreshToken }
        );
        const tokens = res.data.data?.tokens;
        if (tokens) {
          await secureTokenStorage.setTokens(tokens.accessToken, tokens.refreshToken);
          original.headers.Authorization = `Bearer ${tokens.accessToken}`;
          return mobileApi(original);
        }
      } catch {
        await secureTokenStorage.clear();
      }
    }
    return Promise.reject(error);
  }
);
