import {
  clearRefreshToken,
  getRefreshToken,
  setRefreshToken,
} from '@/native/auth/authTokenStorage';

import { clearAccessToken, setAccessToken } from './accessTokenMemory';
import { authenticatedRequest, NativeApiError } from './authenticatedRequest';

jest.mock('@/native/auth/authTokenStorage', () => ({
  clearRefreshToken: jest.fn(),
  getRefreshToken: jest.fn(),
  setRefreshToken: jest.fn(),
}));

const mockClearRefreshToken = jest.mocked(clearRefreshToken);
const mockGetRefreshToken = jest.mocked(getRefreshToken);
const mockSetRefreshToken = jest.mocked(setRefreshToken);
const mockFetch = jest.fn();
const originalFetch = globalThis.fetch;

const createResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
  }) as unknown as Response;

describe('authenticatedRequest', () => {
  const originalApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

  beforeAll(() => {
    globalThis.fetch = mockFetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockReset();
    clearAccessToken();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://chapchap.example.com/api';
    mockGetRefreshToken.mockResolvedValue('refresh-token');
    mockSetRefreshToken.mockResolvedValue(undefined);
    mockClearRefreshToken.mockResolvedValue(undefined);
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;

    if (originalApiBaseUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_BASE_URL;
      return;
    }

    process.env.EXPO_PUBLIC_API_BASE_URL = originalApiBaseUrl;
  });

  it.each([
    'https://chapchap.example.com/api',
    'https://chapchap.example.com/api/',
    'https://chapchap.example.com/api/v1',
    'https://chapchap.example.com/api/v1/',
  ])('%s에서 /v1 인증 요청을 보내고 회전된 토큰을 저장한다', async (apiBaseUrl) => {
    process.env.EXPO_PUBLIC_API_BASE_URL = apiBaseUrl;
    mockFetch
      .mockResolvedValueOnce(
        createResponse(200, {
          data: { accessToken: 'access-token', refreshToken: 'rotated-refresh-token' },
        })
      )
      .mockResolvedValueOnce(createResponse(200, { data: { receiptImageId: 15 } }));

    await expect(
      authenticatedRequest<{ receiptImageId: number }>('/consumptions/receipt-ocr', {
        method: 'POST',
      })
    ).resolves.toEqual({ receiptImageId: 15 });

    expect(mockFetch).toHaveBeenNthCalledWith(
      1,
      'https://chapchap.example.com/api/v1/auth/token/refresh',
      expect.objectContaining({ body: JSON.stringify({ refreshToken: 'refresh-token' }) })
    );
    expect(mockSetRefreshToken).toHaveBeenCalledWith('rotated-refresh-token');
    expect(mockFetch).toHaveBeenNthCalledWith(
      2,
      'https://chapchap.example.com/api/v1/consumptions/receipt-ocr',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer access-token' },
      })
    );
  });

  it.each(['initial', 'retry'])(
    '%s 인증 갱신을 기다리던 OCR을 취소해도 다른 API는 같은 갱신을 이어서 사용한다',
    async (phase) => {
      if (phase === 'retry') setAccessToken('expired-token');

      let markRefreshStarted: () => void = () => {};
      const refreshStarted = new Promise<void>((resolve) => {
        markRefreshStarted = resolve;
      });
      let resolveRefresh: (response: Response) => void = () => {};
      const refreshResponse = new Promise<Response>((resolve) => {
        resolveRefresh = resolve;
      });
      const refreshUrl = 'https://chapchap.example.com/api/v1/auth/token/refresh';
      mockFetch.mockImplementation(async (url: string, options: RequestInit) => {
        if (url === refreshUrl) {
          markRefreshStarted();
          return refreshResponse;
        }
        if (url.endsWith('/consumptions/receipt-ocr')) return createResponse(401, {});
        if (
          options.headers &&
          'Authorization' in options.headers &&
          options.headers.Authorization === 'Bearer expired-token'
        ) {
          return createResponse(401, {});
        }
        return createResponse(200, { data: { consumptionId: 19 } });
      });
      const controller = new AbortController();
      const ocr = authenticatedRequest('/consumptions/receipt-ocr', {
        method: 'POST',
        signal: controller.signal,
      });
      const assertion = expect(ocr).rejects.toHaveProperty('name', 'AbortError');
      await refreshStarted;
      const save = authenticatedRequest('/consumptions', { method: 'POST' });
      controller.abort();
      await assertion;

      const refreshCall = mockFetch.mock.calls.find(([url]) => url === refreshUrl);
      expect(refreshCall?.[1].signal).toBeUndefined();
      resolveRefresh(
        createResponse(200, {
          data: { accessToken: 'new-access-token', refreshToken: 'rotated-refresh-token' },
        })
      );

      await expect(save).resolves.toEqual({ consumptionId: 19 });
      expect(mockSetRefreshToken).toHaveBeenCalledWith('rotated-refresh-token');
      expect(mockFetch.mock.calls.filter(([url]) => url === refreshUrl)).toHaveLength(1);
      expect(
        mockFetch.mock.calls.filter(([url]) => url.endsWith('/consumptions/receipt-ocr'))
      ).toHaveLength(phase === 'retry' ? 1 : 0);
    }
  );

  it('취소 후 도착한 응답 본문은 OCR 결과로 반환하지 않는다', async () => {
    setAccessToken('access-token');
    const controller = new AbortController();
    let markBodyStarted: () => void = () => {};
    const bodyStarted = new Promise<void>((resolve) => {
      markBodyStarted = resolve;
    });
    let resolveBody: (body: unknown) => void = () => {};
    const json = () => {
      markBodyStarted();
      return new Promise((resolve) => {
        resolveBody = resolve;
      });
    };
    mockFetch.mockResolvedValueOnce({ ok: true, status: 200, json });
    const request = authenticatedRequest('/consumptions/receipt-ocr', {
      signal: controller.signal,
    });
    const assertion = expect(request).rejects.toHaveProperty('name', 'AbortError');
    await bodyStarted;
    expect(mockFetch.mock.calls[0][1].signal).toBe(controller.signal);
    controller.abort();
    resolveBody({ data: { receiptImageId: 15 } });
    await assertion;
  });

  it('이미 취소된 요청은 인증 갱신이나 OCR을 시작하지 않는다', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      authenticatedRequest('/consumptions/receipt-ocr', { signal: controller.signal })
    ).rejects.toHaveProperty('name', 'AbortError');
    expect(mockGetRefreshToken).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('API 실패 시 서버 메시지와 상태 코드를 보존한다', async () => {
    mockFetch
      .mockResolvedValueOnce(
        createResponse(200, {
          data: { accessToken: 'access-token', refreshToken: 'rotated-refresh-token' },
        })
      )
      .mockResolvedValueOnce(
        createResponse(422, { code: 'CONSUMPTION008', message: '영수증 인식에 실패했습니다.' })
      );

    await expect(authenticatedRequest('/consumptions/receipt-ocr')).rejects.toEqual(
      expect.objectContaining<Partial<NativeApiError>>({
        message: '영수증 인식에 실패했습니다.',
        status: 422,
        code: 'CONSUMPTION008',
      })
    );
  });

  it('Refresh Token 재발급이 401로 거절되면 인증 정보를 지운다', async () => {
    mockFetch.mockResolvedValueOnce(createResponse(401, { message: '만료된 Refresh Token' }));

    await expect(authenticatedRequest('/consumptions/receipt-ocr')).rejects.toThrow(
      '만료된 Refresh Token'
    );

    expect(mockClearRefreshToken).toHaveBeenCalledTimes(1);
  });

  it('Refresh Token 재발급이 일시적인 서버 오류로 실패하면 인증 정보를 유지한다', async () => {
    mockFetch.mockResolvedValueOnce(createResponse(500, { message: '서버 오류' }));

    await expect(authenticatedRequest('/consumptions/receipt-ocr')).rejects.toThrow('서버 오류');

    expect(mockClearRefreshToken).not.toHaveBeenCalled();
  });

  it('Refresh Token 재발급이 네트워크 오류로 실패하면 인증 정보를 유지한다', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Network request failed'));

    await expect(authenticatedRequest('/consumptions/receipt-ocr')).rejects.toThrow(
      'Network request failed'
    );

    expect(mockClearRefreshToken).not.toHaveBeenCalled();
  });
});
