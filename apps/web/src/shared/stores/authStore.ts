import { create } from 'zustand';

export type AnalyticsAuthentication = { type: 'login' | 'signup'; signupDate?: string };

type AuthStore = {
  analyticsAuthentication: AnalyticsAuthentication | null;
  setAnalyticsAuthentication: (authentication: AnalyticsAuthentication | null) => void;
  accessToken: string | null;
  signupToken: string | null;
  isInitialized: boolean;
  isAuthenticated: boolean;
  setAccessToken: (accessToken: string | null) => void;
  setSignupToken: (signupToken: string | null) => void;
  setInitialized: (isInitialized: boolean) => void;
  clearAuth: () => void;
};

const INITIAL_AUTH_STATE = {
  analyticsAuthentication: null,
  accessToken: null,
  signupToken: null,
  isInitialized: false,
  isAuthenticated: false,
} as const;

/** 로그인 토큰과 인증 초기화 상태를 메모리에서 관리합니다. */
export const useAuthStore = create<AuthStore>((set) => ({
  ...INITIAL_AUTH_STATE,
  setAnalyticsAuthentication: (analyticsAuthentication) => set({ analyticsAuthentication }),
  setAccessToken: (accessToken) =>
    set({
      accessToken,
      signupToken: null,
      ...(!accessToken ? { analyticsAuthentication: null } : {}),
      isAuthenticated: Boolean(accessToken),
    }),
  setSignupToken: (signupToken) =>
    set({
      analyticsAuthentication: null,
      accessToken: null,
      signupToken,
      isAuthenticated: false,
    }),
  setInitialized: (isInitialized) => set({ isInitialized }),
  clearAuth: () =>
    set({
      analyticsAuthentication: null,
      accessToken: null,
      signupToken: null,
      isAuthenticated: false,
    }),
}));
