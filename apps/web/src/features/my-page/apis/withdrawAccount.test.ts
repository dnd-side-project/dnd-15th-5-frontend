import { axiosInstance } from '@/shared/apis';
import { isNativeApp, requestToNative } from '@/shared/lib/bridge';

import { redirectToAccountWithdrawal, requestAccountWithdrawal } from './withdrawAccount';

jest.mock('@/shared/apis', () => ({
  axiosInstance: { delete: jest.fn() },
}));

jest.mock('@/shared/lib/bridge', () => ({ isNativeApp: jest.fn(), requestToNative: jest.fn() }));

const mockDelete = jest.mocked(axiosInstance.delete);

describe('requestAccountWithdrawal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('즉시 탈퇴 응답이면 완료 결과를 반환한다', async () => {
    mockDelete.mockResolvedValue({ status: 200, headers: {} } as never);

    await expect(requestAccountWithdrawal()).resolves.toEqual({ type: 'completed' });
    expect(mockDelete).toHaveBeenCalledWith('/v1/accounts/me');
  });

  it('재인증이 필요하면 Location 헤더를 반환한다', async () => {
    mockDelete.mockResolvedValue({
      status: 202,
      headers: { location: 'https://accounts.google.com/reauthenticate' },
    } as never);

    await expect(requestAccountWithdrawal()).resolves.toEqual({
      type: 'reauthentication-required',
      location: 'https://accounts.google.com/reauthenticate',
    });
  });

  it('202 응답에 Location 헤더가 없으면 실패한다', async () => {
    mockDelete.mockResolvedValue({ status: 202, headers: {} } as never);

    await expect(requestAccountWithdrawal()).rejects.toThrow(
      '회원 탈퇴 재인증 주소가 응답에 없습니다.'
    );
  });
});

describe('앱 탈퇴 재인증', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(isNativeApp).mockReturnValue(true);
  });

  it.each([
    ['success', 'completed'],
    ['cancelled', 'cancelled'],
  ] as const)('%s 결과를 반환한다', async (status, expected) => {
    jest
      .mocked(requestToNative)
      .mockResolvedValue(status === 'success' ? { status: 'success' } : { status: 'cancelled' });

    await expect(redirectToAccountWithdrawal('https://accounts.google.com/auth')).resolves.toBe(
      expected
    );
    expect(requestToNative).toHaveBeenCalledWith('startAccountWithdrawal', {
      location: 'https://accounts.google.com/auth',
    });
  });

  it('네이티브 재인증 오류를 전달한다', async () => {
    jest.mocked(requestToNative).mockResolvedValue({ status: 'error', error: 'withdrawal_failed' });

    await expect(redirectToAccountWithdrawal('https://accounts.google.com/auth')).rejects.toThrow(
      'withdrawal_failed'
    );
  });

  it('오래 열린 인증을 닫은 결과는 별도 만료 안내로 전달한다', async () => {
    jest
      .mocked(requestToNative)
      .mockResolvedValue({ status: 'error', error: 'oauth_session_expired' });

    await expect(redirectToAccountWithdrawal('https://accounts.google.com/auth')).resolves.toBe(
      'expired'
    );
  });
});
