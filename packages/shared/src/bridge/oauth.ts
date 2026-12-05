/** 앱이 오래 열린 인증 창을 닫은 뒤 재시도가 필요함을 알리는 오류입니다. */
export const OAUTH_SESSION_EXPIRED_ERROR = 'oauth_session_expired';

const OAUTH_CANCELLATION_ERRORS = new Set([
  'oauth_cancelled',
  'access_denied',
  'cancelled',
  'canceled',
]);

/** OAuth 제공자 오류가 사용자 취소를 의미하는지 확인합니다. */
export const isOAuthCancellationError = (oauthError: string) =>
  OAUTH_CANCELLATION_ERRORS.has(oauthError);
