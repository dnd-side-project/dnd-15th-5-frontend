import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { startSocialLogin } from './startSocialLogin';

jest.mock('expo-linking', () => ({ createURL: jest.fn() }));
jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(),
  WebBrowserResultType: {
    CANCEL: 'cancel',
    DISMISS: 'dismiss',
  },
}));

const mockCreateUrl = jest.mocked(Linking.createURL);
const mockOpenAuthSessionAsync = jest.mocked(WebBrowser.openAuthSessionAsync);

describe('startSocialLogin', () => {
  const originalApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://chapchap.kr/api';
    mockCreateUrl.mockReturnValue('chapchap://oauth/callback');
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = originalApiBaseUrl;
  });

  it('외부 인증 세션에서 받은 loginCode를 반환한다', async () => {
    mockOpenAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'chapchap://oauth/callback?loginCode=login-code',
    });

    await expect(startSocialLogin('kakao', 'a'.repeat(43))).resolves.toEqual({
      status: 'success',
      loginCode: 'login-code',
    });
    expect(mockCreateUrl).toHaveBeenCalledWith('/oauth/callback');
    expect(mockOpenAuthSessionAsync).toHaveBeenCalledWith(
      `https://chapchap.kr/api/v1/oauth/kakao/start?client=APP&codeChallenge=${'a'.repeat(43)}`,
      'chapchap://oauth/callback'
    );
  });

  it.each([
    { baseUrl: 'https://chapchap.kr/api/', expectedBase: 'https://chapchap.kr/api/v1' },
    { baseUrl: 'https://chapchap.kr/dev/api', expectedBase: 'https://chapchap.kr/dev/api/v1' },
    { baseUrl: 'https://chapchap.kr/api/v1', expectedBase: 'https://chapchap.kr/api/v1' },
    { baseUrl: 'https://chapchap.kr/dev/api/v1/', expectedBase: 'https://chapchap.kr/dev/api/v1' },
  ])('$baseUrl에서 /v1 중복 없이 OAuth를 시작한다', async ({ baseUrl, expectedBase }) => {
    process.env.EXPO_PUBLIC_API_BASE_URL = baseUrl;
    mockOpenAuthSessionAsync.mockResolvedValue({ type: WebBrowser.WebBrowserResultType.CANCEL });

    await startSocialLogin('google', 'a'.repeat(43));

    expect(mockOpenAuthSessionAsync).toHaveBeenCalledWith(
      `${expectedBase}/oauth/google/start?client=APP&codeChallenge=${'a'.repeat(43)}`,
      'chapchap://oauth/callback'
    );
  });

  it.each([WebBrowser.WebBrowserResultType.CANCEL, WebBrowser.WebBrowserResultType.DISMISS])(
    '외부 인증 세션의 %s 결과를 사용자 취소로 반환한다',
    async (type) => {
      mockOpenAuthSessionAsync.mockResolvedValue({ type });

      await expect(startSocialLogin('kakao', 'a'.repeat(43))).resolves.toEqual({
        status: 'cancelled',
      });
    }
  );

  it('callback의 제공자 오류를 보존한다', async () => {
    mockOpenAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'chapchap://oauth/callback?error=invalid_state',
    });

    await expect(startSocialLogin('kakao', 'a'.repeat(43))).resolves.toEqual({
      status: 'error',
      error: 'invalid_state',
    });
  });

  it.each([WebBrowser.WebBrowserResultType.CANCEL, WebBrowser.WebBrowserResultType.DISMISS])(
    '5분 뒤 %s로 닫힌 인증은 만료 안내로 분류하고 새 인증을 시작할 수 있다',
    async (type) => {
      const now = jest.spyOn(Date, 'now').mockReturnValue(0);
      try {
        mockOpenAuthSessionAsync.mockImplementationOnce(async () => {
          now.mockReturnValue(5 * 60_000);
          return { type };
        });

        await expect(startSocialLogin('google', 'a'.repeat(43))).resolves.toEqual({
          status: 'error',
          error: 'oauth_session_expired',
        });

        mockOpenAuthSessionAsync.mockResolvedValueOnce({
          type: 'success',
          url: 'chapchap://oauth/callback?loginCode=new-code',
        });
        await expect(startSocialLogin('google', 'b'.repeat(43))).resolves.toEqual({
          status: 'success',
          loginCode: 'new-code',
        });
        expect(mockOpenAuthSessionAsync).toHaveBeenLastCalledWith(
          `https://chapchap.kr/api/v1/oauth/google/start?client=APP&codeChallenge=${'b'.repeat(43)}`,
          'chapchap://oauth/callback'
        );
      } finally {
        now.mockRestore();
      }
    }
  );

  it('5분이 지나도 정상 성공 callback은 만료로 바꾸지 않는다', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(0);
    try {
      mockOpenAuthSessionAsync.mockImplementationOnce(async () => {
        now.mockReturnValue(6 * 60_000);
        return { type: 'success', url: 'chapchap://oauth/callback?loginCode=late-code' };
      });
      await expect(startSocialLogin('google', 'a'.repeat(43))).resolves.toEqual({
        status: 'success',
        loginCode: 'late-code',
      });
    } finally {
      now.mockRestore();
    }
  });

  it.each(['oauth_cancelled', 'access_denied', 'cancelled', 'canceled'])(
    'callback의 %s는 일반 실패가 아닌 사용자 취소로 반환한다',
    async (error) => {
      mockOpenAuthSessionAsync.mockResolvedValue({
        type: 'success',
        url: `chapchap://oauth/callback?error=${error}`,
      });

      await expect(startSocialLogin('google', 'a'.repeat(43))).resolves.toEqual({
        status: 'cancelled',
      });
    }
  );

  it('탈퇴한 계정의 callback 오류를 웹에 전달하도록 보존한다', async () => {
    mockOpenAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'chapchap://oauth/callback?error=account_withdrawn',
    });

    await expect(startSocialLogin('google', 'a'.repeat(43))).resolves.toEqual({
      status: 'error',
      error: 'account_withdrawn',
    });
  });

  it('callback에 loginCode가 없으면 오류로 반환한다', async () => {
    mockOpenAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'chapchap://oauth/callback',
    });

    await expect(startSocialLogin('google', 'a'.repeat(43))).resolves.toEqual({
      status: 'error',
      error: 'missing_login_code',
    });
  });

  it('등록한 callback과 다른 URL은 loginCode가 있어도 거부한다', async () => {
    mockOpenAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'chapchap://evil/oauth/callback?loginCode=login-code',
    });

    await expect(startSocialLogin('kakao', 'a'.repeat(43))).resolves.toEqual({
      status: 'error',
      error: 'invalid_callback_url',
    });
  });

  it('외부 인증 세션을 열지 못하면 오류를 그대로 전달한다', async () => {
    mockOpenAuthSessionAsync.mockRejectedValue(new Error('Browser unavailable'));

    await expect(startSocialLogin('kakao', 'a'.repeat(43))).rejects.toThrow('Browser unavailable');
  });
});
