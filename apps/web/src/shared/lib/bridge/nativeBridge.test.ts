import { BRIDGE_MESSAGE_KIND } from '@chapchap/shared/bridge';

import { BRIDGE_REQUEST_TIMEOUT_MS } from './constants';
import {
  isNativeApp,
  NativeBridgeRequestError,
  notifyNative,
  requestToNative,
} from './nativeBridge';

import type { BridgeRequest } from '@chapchap/shared/bridge';

const postMessage = jest.fn();

const nativeWindow = window as unknown as {
  ReactNativeWebView?: { postMessage: (message: string) => void };
};

const setNativeWebView = (isAvailable: boolean) => {
  if (isAvailable) {
    nativeWindow.ReactNativeWebView = { postMessage };
    return;
  }

  delete nativeWindow.ReactNativeWebView;
};

const getSentRequest = (): BridgeRequest => JSON.parse(postMessage.mock.calls[0][0]);

const respondFromNative = (response: unknown) => {
  window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(response) }));
};

describe('nativeBridge', () => {
  beforeEach(() => {
    postMessage.mockReset();
    setNativeWebView(true);
  });

  describe('isNativeApp', () => {
    it('WebView 환경이면 true를 반환한다', () => {
      expect(isNativeApp()).toBe(true);
    });

    it('일반 브라우저면 false를 반환한다', () => {
      setNativeWebView(false);

      expect(isNativeApp()).toBe(false);
    });
  });

  it('웹 경로 변경 이벤트를 네이티브에 전달한다', () => {
    expect(notifyNative('routeChanged', { pathname: '/home' })).toBe(true);
    expect(JSON.parse(postMessage.mock.calls[0][0])).toEqual({
      kind: BRIDGE_MESSAGE_KIND.EVENT,
      type: 'routeChanged',
      payload: { pathname: '/home' },
    });
  });

  it('일반 브라우저에서는 이벤트를 보내지 않는다', () => {
    setNativeWebView(false);

    expect(notifyNative('routeChanged', { pathname: '/home' })).toBe(false);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('요청을 네이티브로 보내고 응답을 반환한다', async () => {
    const resultPromise = requestToNative('ping', { sentAt: 0 });
    const sentRequest = getSentRequest();

    respondFromNative({
      kind: BRIDGE_MESSAGE_KIND.RESPONSE,
      id: sentRequest.id,
      type: 'ping',
      ok: true,
      result: { platform: 'ios', receivedAt: 1 },
    });

    await expect(resultPromise).resolves.toEqual({ platform: 'ios', receivedAt: 1 });
  });

  it('실패 응답을 받으면 사유와 함께 거부한다', async () => {
    const resultPromise = requestToNative('ping', { sentAt: 0 });
    const sentRequest = getSentRequest();

    respondFromNative({
      kind: BRIDGE_MESSAGE_KIND.RESPONSE,
      id: sentRequest.id,
      type: 'ping',
      ok: false,
      error: { message: '카메라 권한이 없습니다' },
    });

    await expect(resultPromise).rejects.toThrow('카메라 권한이 없습니다');
  });

  it('식별자가 다른 응답은 무시한다', async () => {
    jest.useFakeTimers();
    const resultPromise = requestToNative('ping', { sentAt: 0 });

    respondFromNative({
      kind: BRIDGE_MESSAGE_KIND.RESPONSE,
      id: 'other-request-id',
      type: 'ping',
      ok: true,
      result: { platform: 'ios', receivedAt: 1 },
    });
    jest.advanceTimersByTime(BRIDGE_REQUEST_TIMEOUT_MS.ping);

    await expect(resultPromise).rejects.toThrow('만료');
    jest.useRealTimers();
  });

  it('형식이 잘못된 성공 응답은 무시한다', async () => {
    jest.useFakeTimers();
    const resultPromise = requestToNative('ping', { sentAt: 0 });
    const sentRequest = getSentRequest();

    respondFromNative({
      kind: BRIDGE_MESSAGE_KIND.RESPONSE,
      id: sentRequest.id,
      type: 'ping',
      ok: true,
      result: { platform: 'ios' },
    });
    jest.advanceTimersByTime(BRIDGE_REQUEST_TIMEOUT_MS.ping);

    await expect(resultPromise).rejects.toThrow('만료');
    jest.useRealTimers();
  });

  it('요청 전송에 실패하면 대기 요청을 남기지 않고 거부한다', async () => {
    jest.useFakeTimers();
    postMessage.mockImplementation(() => {
      throw new Error('전송 실패');
    });

    await expect(requestToNative('ping', { sentAt: 0 })).rejects.toThrow('전송 실패');

    // 대기 목록이 정리됐다면, 뒤늦게 같은 요청의 응답이 와도 아무 일도 일어나지 않는다
    jest.advanceTimersByTime(BRIDGE_REQUEST_TIMEOUT_MS.ping);
    expect(jest.getTimerCount()).toBe(0);
    jest.useRealTimers();
  });

  it('이미지 저장은 사용자 권한 선택을 고려한 제한 시간을 적용한다', async () => {
    jest.useFakeTimers();
    const resultPromise = requestToNative('saveImage', {
      base64: 'base64-image',
      fileName: '리포트.png',
    });

    jest.advanceTimersByTime(BRIDGE_REQUEST_TIMEOUT_MS.saveImage - 1);
    expect(jest.getTimerCount()).toBe(1);

    jest.advanceTimersByTime(1);
    await expect(resultPromise).rejects.toEqual(
      expect.objectContaining({
        name: 'NativeBridgeRequestError',
        reason: 'timeout',
        message: expect.stringContaining('만료'),
      })
    );
    await expect(resultPromise).rejects.toBeInstanceOf(NativeBridgeRequestError);
    jest.useRealTimers();
  });

  it('현재 위치 조회는 GPS 응답을 고려한 제한 시간을 적용한다', async () => {
    jest.useFakeTimers();
    const resultPromise = requestToNative('getCurrentPosition', {});

    jest.advanceTimersByTime(BRIDGE_REQUEST_TIMEOUT_MS.getCurrentPosition - 1);
    expect(jest.getTimerCount()).toBe(1);

    jest.advanceTimersByTime(1);
    await expect(resultPromise).rejects.toThrow('만료');
    jest.useRealTimers();
  });

  it.each([
    { status: 'success' },
    { status: 'cancelled' },
    { status: 'error', error: 'withdrawal_failed' },
  ] as const)('5분을 넘긴 탈퇴 재인증의 $status 결과도 전달한다', async (result) => {
    jest.useFakeTimers();
    try {
      const settled = jest.fn();
      const promise = requestToNative('startAccountWithdrawal', {
        location: 'https://accounts.google.com/auth',
      });
      const completion = promise.then(settled, settled);
      const request = getSentRequest();

      await jest.advanceTimersByTimeAsync(6 * 60_000);
      expect(settled).not.toHaveBeenCalled();

      const response = {
        kind: BRIDGE_MESSAGE_KIND.RESPONSE,
        id: request.id,
        type: request.type,
        ok: true,
        result,
      };
      respondFromNative(response);
      await completion;
      expect(settled).toHaveBeenCalledWith(result);

      respondFromNative(response);
      expect(settled).toHaveBeenCalledTimes(1);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it.each([
    { status: 'success', loginCode: 'late-code' },
    { status: 'cancelled' },
    { status: 'error', error: 'oauth_failed' },
    { status: 'error', error: 'account_withdrawn' },
  ] as const)('5분을 넘긴 로그인 인증의 $status 결과도 한 번만 전달한다', async (result) => {
    jest.useFakeTimers();
    try {
      const settled = jest.fn();
      const promise = requestToNative('startSocialLogin', {
        provider: 'google',
        codeChallenge: 'a'.repeat(43),
      });
      const completion = promise.then(settled, settled);
      const request = getSentRequest();

      await jest.advanceTimersByTimeAsync(6 * 60_000);
      expect(settled).not.toHaveBeenCalled();

      const response = { kind: 'response', id: request.id, type: request.type, ok: true, result };
      respondFromNative(response);
      await completion;
      respondFromNative(response);
      expect(settled).toHaveBeenCalledTimes(1);
      expect(settled).toHaveBeenCalledWith(result);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('WebView 환경이 아니면 요청하지 않고 거부한다', async () => {
    setNativeWebView(false);

    await expect(requestToNative('ping', { sentAt: 0 })).rejects.toThrow('WebView 환경이 아니');
    expect(postMessage).not.toHaveBeenCalled();
  });
});
