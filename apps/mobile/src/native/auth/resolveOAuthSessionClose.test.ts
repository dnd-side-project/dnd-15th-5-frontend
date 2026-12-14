import { OAUTH_SESSION_EXPIRED_ERROR } from '@chapchap/shared/bridge';

import { OAUTH_SESSION_RETRY_AFTER_MS, resolveOAuthSessionClose } from './resolveOAuthSessionClose';

it('5분 이전에 닫힌 인증은 일반 취소로 반환한다', () => {
  expect(resolveOAuthSessionClose(1000, 1000 + OAUTH_SESSION_RETRY_AFTER_MS - 1)).toEqual({
    status: 'cancelled',
  });
});

it.each([0, 60_000])('5분 경과 후 %dms에 닫힌 인증은 재시도 안내 결과를 반환한다', (extra) => {
  expect(resolveOAuthSessionClose(1000, 1000 + OAUTH_SESSION_RETRY_AFTER_MS + extra)).toEqual({
    status: 'error',
    error: OAUTH_SESSION_EXPIRED_ERROR,
  });
});
