import { getAnalyticsErrorType } from './recordError';

it('오류는 코드로만 분류하고 원문을 반환하지 않는다', () => {
  expect(getAnalyticsErrorType({ code: 'ERR_NETWORK', message: 'private' })).toBe('network');
  expect(getAnalyticsErrorType({ code: 'ECONNABORTED' })).toBe('timeout');
  expect(getAnalyticsErrorType({ response: { status: 401, data: 'private' } })).toBe(
    'unauthorized'
  );
  expect(getAnalyticsErrorType({ response: { status: 500 } })).toBe('server');
  expect(getAnalyticsErrorType(new Error('private'), 'upload')).toBe('upload');
});
