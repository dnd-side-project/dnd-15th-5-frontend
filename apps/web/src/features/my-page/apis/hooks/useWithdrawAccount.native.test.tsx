import { useQueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { useNavigate } from 'react-router-dom';

import { axiosInstance } from '@/shared/apis';
import { clearAuthenticationTokens } from '@/shared/apis/authTokenLifecycle';
import { useToast } from '@/shared/ui/toast';

import { useWithdrawAccount } from './useWithdrawAccount';

jest.mock('@tanstack/react-query', () => ({ useQueryClient: jest.fn() }));
jest.mock('react-router-dom', () => ({ useNavigate: jest.fn() }));
jest.mock('@/shared/apis', () => ({ axiosInstance: { delete: jest.fn() } }));
jest.mock('@/shared/apis/authTokenLifecycle', () => ({ clearAuthenticationTokens: jest.fn() }));
jest.mock('@/shared/ui/toast', () => ({ useToast: jest.fn() }));

const nativeWindow = window as unknown as {
  ReactNativeWebView?: { postMessage: (message: string) => void };
};
const postMessage = jest.fn();
const clearQueries = jest.fn();
const navigate = jest.fn();
const showToast = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  nativeWindow.ReactNativeWebView = { postMessage };
  jest.mocked(useQueryClient).mockReturnValue({ clear: clearQueries } as never);
  jest.mocked(useNavigate).mockReturnValue(navigate);
  jest.mocked(useToast).mockReturnValue({ showToast, closeToast: jest.fn() });
  jest.mocked(clearAuthenticationTokens).mockResolvedValue();
  jest.mocked(axiosInstance.delete).mockResolvedValue({
    status: 202,
    headers: { location: 'https://accounts.google.com/auth' },
  });
});

afterEach(() => {
  delete nativeWindow.ReactNativeWebView;
  jest.useRealTimers();
});

it.each(['success', 'cancelled', 'error'] as const)(
  '실제 브릿지를 통해 6분 뒤 받은 %s 결과에 맞게 탈퇴를 마무리한다',
  async (status) => {
    const { result } = renderHook(() => useWithdrawAccount());
    let withdrawal!: Promise<void>;
    await act(async () => {
      withdrawal = result.current.withdraw();
    });
    const request = JSON.parse(postMessage.mock.calls[0][0]);
    expect(request.type).toBe('startAccountWithdrawal');

    await act(async () => {
      await jest.advanceTimersByTimeAsync(6 * 60_000);
    });
    expect(result.current.isLoading).toBe(true);
    expect(showToast).not.toHaveBeenCalled();
    expect(clearAuthenticationTokens).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: JSON.stringify({
            kind: 'response',
            id: request.id,
            type: request.type,
            ok: true,
            result: status === 'error' ? { status, error: 'withdrawal_failed' } : { status },
          }),
        })
      );
      await withdrawal;
    });

    expect(result.current.isLoading).toBe(false);
    if (status === 'success') {
      expect(clearAuthenticationTokens).toHaveBeenCalledTimes(1);
      expect(clearQueries).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('/', { replace: true });
      expect(showToast).not.toHaveBeenCalled();
    } else {
      expect(clearAuthenticationTokens).not.toHaveBeenCalled();
      expect(clearQueries).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
      if (status === 'error') {
        expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error' }));
      } else {
        expect(showToast).not.toHaveBeenCalled();
      }
    }
  }
);
