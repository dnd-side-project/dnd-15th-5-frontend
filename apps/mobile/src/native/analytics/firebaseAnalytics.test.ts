import { isFirebaseAnalyticsEnabled } from './environment';
import {
  handleAnalyticsCommand,
  initializeFirebaseAnalytics,
  resetFirebaseAnalyticsForTest,
} from './firebaseAnalytics';

const mockLogEvent = jest.fn();
const mockContext = { logEvent: mockLogEvent };
const mockSetUserId = jest.fn();
const mockSetUserProperties = jest.fn();
const mockSetCollection = jest.fn();
const mockGetApps = jest.fn();
const mockGetAnalytics = jest.fn();

jest.mock('./environment', () => ({ isFirebaseAnalyticsEnabled: jest.fn() }));
jest.mock('@react-native-firebase/app', () => ({ getApps: () => mockGetApps() }));
jest.mock('@react-native-firebase/analytics', () => ({
  getAnalytics: () => mockGetAnalytics(),
  setUserId: (...args: unknown[]) => mockSetUserId(...args),
  setUserProperties: (...args: unknown[]) => mockSetUserProperties(...args),
  setAnalyticsCollectionEnabled: (...args: unknown[]) => mockSetCollection(...args),
}));

describe('Firebase Analytics 운영 수집', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetFirebaseAnalyticsForTest();
    jest.mocked(isFirebaseAnalyticsEnabled).mockReturnValue(true);
    mockGetApps.mockReturnValue([{}]);
    mockGetAnalytics.mockReturnValue(mockContext);
    mockSetUserId.mockResolvedValue(undefined);
    mockSetUserProperties.mockResolvedValue(undefined);
    mockSetCollection.mockResolvedValue(undefined);
    mockLogEvent.mockResolvedValue(undefined);
  });
  it('수집이 차단된 앱에서는 SDK를 읽지 않는다', async () => {
    jest.mocked(isFirebaseAnalyticsEnabled).mockReturnValue(false);
    await handleAnalyticsCommand({ action: 'track', event: { eventName: 'login' } });
    expect(mockGetApps).not.toHaveBeenCalled();
    expect(mockGetAnalytics).not.toHaveBeenCalled();
  });
  it('검증된 직접 유입만 Firebase campaign_details로 전달한다', async () => {
    await handleAnalyticsCommand({
      action: 'track',
      event: {
        eventName: 'campaign_opened',
        properties: { source: 'qr', medium: 'offline', campaign: 'qr_poster' },
      },
    });
    expect(mockLogEvent).toHaveBeenCalledWith('campaign_details', {
      source: 'qr',
      medium: 'offline',
      campaign: 'qr_poster',
    });
    mockLogEvent.mockClear();
    await handleAnalyticsCommand({
      action: 'track',
      event: {
        eventName: 'campaign_opened',
        // @ts-expect-error 외부 링크가 타입을 우회해도 등록되지 않은 값은 전송하지 않는다.
        properties: { source: 'private@example.com', medium: 'offline', campaign: 'qr_poster' },
      },
    });
    expect(mockLogEvent).not.toHaveBeenCalled();
  });

  it('Firebase 설정이 없거나 SDK 로딩에 실패해도 서비스 오류로 전파하지 않는다', async () => {
    mockGetApps.mockReturnValue([]);
    expect(await initializeFirebaseAnalytics()).toBeNull();
    expect(mockSetCollection).not.toHaveBeenCalled();
    resetFirebaseAnalyticsForTest();
    mockGetApps.mockImplementationOnce(() => {
      throw new Error('missing native module');
    });
    expect(await initializeFirebaseAnalytics()).toBeNull();
  });

  it('초기 식별자를 정리하고 로그인 뒤 이벤트, 로그아웃 순서로 처리한다', async () => {
    await Promise.all([
      handleAnalyticsCommand({ action: 'identify', userId: 123 }),
      handleAnalyticsCommand({ action: 'track', event: { eventName: 'signup_completed' } }),
      handleAnalyticsCommand({ action: 'reset' }),
    ]);
    expect(mockGetAnalytics).toHaveBeenCalledTimes(1);
    expect(mockSetCollection).toHaveBeenCalledWith(mockContext, true);
    expect(mockSetUserId.mock.calls.map((call) => call[1])).toEqual([null, '123', null]);
    expect(mockSetUserId.mock.invocationCallOrder[1]).toBeLessThan(
      mockLogEvent.mock.invocationCallOrder[0]!
    );
    expect(mockLogEvent.mock.invocationCallOrder[0]).toBeLessThan(
      mockSetUserId.mock.invocationCallOrder[2]!
    );
    expect(mockLogEvent).toHaveBeenCalledWith('sign_up', undefined);
  });

  it('단계 이벤트는 GA에서 제외하고 허용 사용자 속성만 문자열로 보낸다', async () => {
    await handleAnalyticsCommand({ action: 'track', event: { eventName: 'favorite_list_viewed' } });
    await handleAnalyticsCommand({
      action: 'setUserProperties',
      properties: { has_report: true, total_record_count: 3 },
    });
    expect(mockLogEvent).not.toHaveBeenCalled();
    expect(mockSetUserProperties).toHaveBeenLastCalledWith(mockContext, {
      has_report: 'true',
      total_record_count: '3',
    });
  });

  it('로그아웃 식별 정리가 실패하면 이후 수집을 중단한다', async () => {
    await handleAnalyticsCommand({ action: 'identify', userId: 123 });
    mockSetUserId.mockRejectedValueOnce(new Error('reset failed'));
    await handleAnalyticsCommand({ action: 'reset' });
    await handleAnalyticsCommand({ action: 'track', event: { eventName: 'login' } });
    expect(mockSetCollection).toHaveBeenLastCalledWith(mockContext, false);
    expect(mockLogEvent).not.toHaveBeenCalled();
  });
});
