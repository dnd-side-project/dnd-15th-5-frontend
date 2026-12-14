import { OAUTH_SESSION_EXPIRED_ERROR } from '@chapchap/shared/bridge';

// 서버의 RedisOAuthSessionStore.STATE_TTL과 같은 5분을 복귀 안내 기준으로 사용합니다.
export const OAUTH_SESSION_RETRY_AFTER_MS = 5 * 60_000;

type OAuthSessionCloseResult = { status: 'cancelled' } | { status: 'error'; error: string };

/** 콜백 없이 닫힌 세션만 경과 시간으로 분류하며 서버의 실제 state 만료를 단정하지 않습니다. */
export const resolveOAuthSessionClose = (
  startedAt: number,
  closedAt = Date.now()
): OAuthSessionCloseResult =>
  closedAt - startedAt >= OAUTH_SESSION_RETRY_AFTER_MS
    ? { status: 'error', error: OAUTH_SESSION_EXPIRED_ERROR }
    : { status: 'cancelled' };
