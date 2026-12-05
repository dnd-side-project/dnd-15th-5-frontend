import { StartClient } from '@/features/auth/apis/dto';
import { AUTH_FLOW_ERROR_CODE } from '@/features/auth/errors';
import { requestToNative } from '@/shared/lib/bridge';

import { clearOAuthSession } from './oauthSession';
import { prepareOAuthLogin } from './prepareOAuthLogin';
import { startSocialLogin } from './startSocialLogin';

jest.mock('./prepareOAuthLogin', () => ({ prepareOAuthLogin: jest.fn() }));
jest.mock('./oauthSession', () => ({ clearOAuthSession: jest.fn() }));
jest.mock('@/shared/lib/bridge', () => ({ requestToNative: jest.fn() }));

const mockPrepareOAuthLogin = jest.mocked(prepareOAuthLogin);
const mockRequestToNative = jest.mocked(requestToNative);
const mockClearOAuthSession = jest.mocked(clearOAuthSession);

describe('startSocialLogin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['kakao', 'google'] as const)(
    '%s 로그인은 /v1 시작 주소로 이동한다',
    async (provider) => {
      const redirect = jest.fn();
      mockPrepareOAuthLogin.mockResolvedValue({
        client: StartClient.WEB,
        codeChallenge: 'code-challenge',
      });

      await startSocialLogin(provider, redirect);

      expect(redirect).toHaveBeenCalledWith(
        `/api/v1/oauth/${provider}/start?client=WEB&codeChallenge=code-challenge`
      );
    }
  );

  it('앱에서는 네이티브 OAuth 결과의 loginCode로 웹 callback에 이동한다', async () => {
    const redirect = jest.fn();
    mockPrepareOAuthLogin.mockResolvedValue({
      client: StartClient.APP,
      codeChallenge: 'code-challenge',
    });
    mockRequestToNative.mockResolvedValue({ status: 'success', loginCode: 'login-code' });

    await startSocialLogin('kakao', redirect);

    expect(mockRequestToNative).toHaveBeenCalledWith('startSocialLogin', {
      provider: 'kakao',
      codeChallenge: 'code-challenge',
    });
    expect(redirect).toHaveBeenCalledWith('/auth/callback?loginCode=login-code');
  });

  it('앱 외부 인증을 취소하면 OAuth 임시 정보를 정리하고 취소 오류를 반환한다', async () => {
    mockPrepareOAuthLogin.mockResolvedValue({
      client: StartClient.APP,
      codeChallenge: 'code-challenge',
    });
    mockRequestToNative.mockResolvedValue({ status: 'cancelled' });

    await expect(startSocialLogin('kakao')).rejects.toMatchObject({
      code: AUTH_FLOW_ERROR_CODE.OAUTH_CANCELLED,
    });
    expect(mockClearOAuthSession).toHaveBeenCalledTimes(1);
  });

  it.each(['google', 'kakao'] as const)(
    '앱의 %s 탈퇴 계정 오류는 웹과 같은 callback 안내 화면으로 전달한다',
    async (provider) => {
      const redirect = jest.fn();
      mockPrepareOAuthLogin.mockResolvedValue({
        client: StartClient.APP,
        codeChallenge: 'code-challenge',
      });
      mockRequestToNative.mockResolvedValue({ status: 'error', error: 'account_withdrawn' });

      await startSocialLogin(provider, redirect);

      expect(redirect).toHaveBeenCalledWith('/auth/callback?error=account_withdrawn');
      expect(redirect).toHaveBeenCalledTimes(1);
      expect(mockClearOAuthSession).toHaveBeenCalledTimes(1);
    }
  );

  it.each([
    'oauth_failed',
    'invalid_state',
    'invalid_callback_url',
    'missing_login_code',
    'oauth_session_expired',
  ])('앱의 %s 오류를 공통 callback 처리로 전달한다', async (error) => {
    const redirect = jest.fn();
    mockPrepareOAuthLogin.mockResolvedValue({
      client: StartClient.APP,
      codeChallenge: 'code-challenge',
    });
    mockRequestToNative.mockResolvedValue({ status: 'error', error });

    await startSocialLogin('google', redirect);

    expect(redirect).toHaveBeenCalledWith(`/auth/callback?error=${error}`);
    expect(redirect).toHaveBeenCalledTimes(1);
    expect(mockClearOAuthSession).toHaveBeenCalledTimes(1);
  });

  it('네이티브 요청 자체가 실패하면 임시 인증 정보를 지우고 다시 시도할 수 있게 오류를 반환한다', async () => {
    const redirect = jest.fn();
    mockPrepareOAuthLogin.mockResolvedValue({
      client: StartClient.APP,
      codeChallenge: 'code-challenge',
    });
    mockRequestToNative.mockRejectedValue(new Error('Browser unavailable'));

    await expect(startSocialLogin('google', redirect)).rejects.toThrow('Browser unavailable');
    expect(mockClearOAuthSession).toHaveBeenCalledTimes(1);
    expect(redirect).not.toHaveBeenCalled();
  });
});
