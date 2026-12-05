import type { AnalyticsEventProperties } from '../contracts/types';

/** 오류 본문·메시지를 보내지 않고 상태 코드와 오류 종류만 분류한다. */
export const getAnalyticsErrorType = (
  error: unknown,
  fallback: AnalyticsEventProperties['record_save_failed']['error_type'] = 'unknown'
): AnalyticsEventProperties['record_save_failed']['error_type'] => {
  if (!error || typeof error !== 'object') return fallback;
  const value = error as { code?: string; response?: { status?: number }; name?: string };
  if (value.code === 'ECONNABORTED' || value.code === 'ETIMEDOUT' || value.name === 'TimeoutError')
    return 'timeout';
  if (value.code === 'ERR_NETWORK') return 'network';
  const status = value.response?.status;
  if (status === 401 || status === 403) return 'unauthorized';
  if (status && status >= 500) return 'server';
  if (status && status >= 400) return 'validation';
  return fallback;
};
