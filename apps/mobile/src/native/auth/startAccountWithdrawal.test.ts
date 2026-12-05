import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { startAccountWithdrawal } from './startAccountWithdrawal';

jest.mock('expo-linking', () => ({ createURL: jest.fn() }));
jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(),
  WebBrowserResultType: { CANCEL: 'cancel', DISMISS: 'dismiss' },
}));

const location = 'https://accounts.google.com/o/oauth2/v2/auth?state=withdrawal-state';
const callback = 'chapchap://oauth/callback';
const mockOpenAuthSession = jest.mocked(WebBrowser.openAuthSessionAsync);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(Linking.createURL).mockReturnValue(callback);
});

it('서버가 발급한 재인증 URL을 보존하고 앱 복귀 후 완료를 반환한다', async () => {
  mockOpenAuthSession.mockResolvedValue({ type: 'success', url: `${callback}?withdrawal=success` });

  await expect(startAccountWithdrawal(location)).resolves.toEqual({ status: 'success' });
  expect(mockOpenAuthSession).toHaveBeenCalledWith(location, callback);
});

it.each([WebBrowser.WebBrowserResultType.CANCEL, WebBrowser.WebBrowserResultType.DISMISS])(
  '인증 세션 %s를 취소로 처리한다',
  async (type) => {
    mockOpenAuthSession.mockResolvedValue({ type });

    await expect(startAccountWithdrawal(location)).resolves.toEqual({ status: 'cancelled' });
  }
);

it.each([
  ['error=withdrawal_cancelled', { status: 'cancelled' }],
  ['error=oauth_cancelled', { status: 'cancelled' }],
  ['error=access_denied', { status: 'cancelled' }],
  ['error=cancelled', { status: 'cancelled' }],
  ['error=canceled', { status: 'cancelled' }],
  ['error=withdrawal_failed', { status: 'error', error: 'withdrawal_failed' }],
  ['loginCode=login-code', { status: 'error', error: 'missing_withdrawal_result' }],
])('callback %s를 탈퇴 결과로 구분한다', async (query, expected) => {
  mockOpenAuthSession.mockResolvedValue({ type: 'success', url: `${callback}?${query}` });

  await expect(startAccountWithdrawal(location)).resolves.toEqual(expected);
});

it('잘못된 callback의 성공 결과를 거부한다', async () => {
  mockOpenAuthSession.mockResolvedValue({
    type: 'success',
    url: 'other://oauth/callback?withdrawal=success',
  });

  await expect(startAccountWithdrawal(location)).resolves.toEqual({
    status: 'error',
    error: 'invalid_callback_url',
  });
});

it.each([
  'http://accounts.google.com/auth',
  'https://evil.example.com/auth',
  'javascript:alert(1)',
])('신뢰하지 않는 재인증 주소 %s를 열지 않는다', async (url) => {
  await expect(startAccountWithdrawal(url)).rejects.toThrow();
  expect(mockOpenAuthSession).not.toHaveBeenCalled();
});

it.each([WebBrowser.WebBrowserResultType.CANCEL, WebBrowser.WebBrowserResultType.DISMISS])(
  '5분 뒤 %s로 닫은 탈퇴 인증은 일반 취소와 구분한다',
  async (type) => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(0);
    try {
      mockOpenAuthSession.mockImplementationOnce(async () => {
        now.mockReturnValue(5 * 60_000);
        return { type };
      });
      await expect(startAccountWithdrawal(location)).resolves.toEqual({
        status: 'error',
        error: 'oauth_session_expired',
      });
    } finally {
      now.mockRestore();
    }
  }
);

it('5분 뒤에도 정상 탈퇴 성공 callback은 보존한다', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(0);
  try {
    mockOpenAuthSession.mockImplementationOnce(async () => {
      now.mockReturnValue(6 * 60_000);
      return { type: 'success', url: `${callback}?withdrawal=success` };
    });
    await expect(startAccountWithdrawal(location)).resolves.toEqual({ status: 'success' });
  } finally {
    now.mockRestore();
  }
});
