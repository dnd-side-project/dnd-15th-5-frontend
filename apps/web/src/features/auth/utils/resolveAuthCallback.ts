import { isOAuthCancellationError, OAUTH_SESSION_EXPIRED_ERROR } from '@chapchap/shared/bridge';

import { AUTH_FLOW_ERROR_CODE, AuthFlowError } from '@/features/auth/errors';

import { clearOAuthSession, consumeOAuthCallback } from './oauthSession';

export type AuthCallbackResult =
  | {
      type: 'tokenExchange';
      credentials: ReturnType<typeof consumeOAuthCallback>;
    }
  | { type: 'oauthCancelled' }
  | { type: 'withdrawalSuccess' }
  | { type: 'withdrawalCancelled' };

/** 로그인과 회원 탈퇴가 공유하는 OAuth 콜백 query를 후속 동작으로 변환합니다. */
export const resolveAuthCallback = (searchParams: URLSearchParams): AuthCallbackResult => {
  if (searchParams.get('withdrawal') === 'success') {
    clearOAuthSession();
    return { type: 'withdrawalSuccess' };
  }

  const callbackError = searchParams.get('error');

  if (callbackError === OAUTH_SESSION_EXPIRED_ERROR) {
    clearOAuthSession();
    throw new AuthFlowError(AUTH_FLOW_ERROR_CODE.OAUTH_SESSION_EXPIRED);
  }

  if (callbackError && isOAuthCancellationError(callbackError)) {
    clearOAuthSession();
    return { type: 'oauthCancelled' };
  }

  if (callbackError === 'withdrawal_cancelled') {
    clearOAuthSession();
    return { type: 'withdrawalCancelled' };
  }

  if (callbackError === 'account_withdrawn') {
    clearOAuthSession();
    throw new AuthFlowError(AUTH_FLOW_ERROR_CODE.ACCOUNT_WITHDRAWN);
  }

  if (callbackError === 'withdrawal_failed') {
    clearOAuthSession();
    throw new AuthFlowError(AUTH_FLOW_ERROR_CODE.WITHDRAWAL_FAILED);
  }

  if (callbackError === 'missing_login_code') {
    clearOAuthSession();
    throw new AuthFlowError(AUTH_FLOW_ERROR_CODE.MISSING_LOGIN_CODE);
  }

  return {
    type: 'tokenExchange',
    credentials: consumeOAuthCallback(searchParams),
  };
};
