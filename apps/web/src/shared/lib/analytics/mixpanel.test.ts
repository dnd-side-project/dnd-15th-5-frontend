/** @jest-environment-options {"url":"https://chapchap.kr/"} */
import mixpanel from 'mixpanel-browser';

import { isNativeApp } from '@/shared/lib/bridge';

import {
  identifyAnalyticsUser,
  initializeAnalytics,
  resetAnalyticsForTest,
  resetAnalyticsUser,
} from './mixpanel';

import { setUserProperties, trackEvent, trackScreen } from './index';

jest.mock('mixpanel-browser', () => ({
  __esModule: true,
  default: {
    init: jest.fn(),
    identify: jest.fn(),
    register: jest.fn(),
    reset: jest.fn(),
    track: jest.fn(),
    people: { set: jest.fn() },
  },
}));
jest.mock('@/shared/lib/env', () => ({
  ANALYTICS_ENABLED: true,
  APP_ENVIRONMENT: 'test',
  IS_DEVELOPMENT: false,
  MIXPANEL_PROJECT_TOKEN: 'test-project-token',
  MIXPANEL_SESSION_REPLAY_PERCENT: 0,
}));
jest.mock('@/shared/lib/bridge', () => ({ isNativeApp: jest.fn(() => false) }));
jest.mock('./deviceIdentity', () => ({ getOrCreateAnalyticsDeviceId: () => 'test-device-id' }));

const sdk = jest.mocked(mixpanel);
const settings = jest.requireMock('@/shared/lib/env') as {
  ANALYTICS_ENABLED: boolean;
  MIXPANEL_PROJECT_TOKEN: string;
};

describe('공통 Analytics와 Mixpanel 어댑터', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    resetAnalyticsForTest();
    settings.ANALYTICS_ENABLED = true;
    settings.MIXPANEL_PROJECT_TOKEN = 'test-project-token';
  });

  it('명시적 수집 허용과 토큰이 모두 있어야 초기화한다', () => {
    settings.ANALYTICS_ENABLED = false;
    initializeAnalytics();
    expect(sdk.init).not.toHaveBeenCalled();
    settings.ANALYTICS_ENABLED = true;
    settings.MIXPANEL_PROJECT_TOKEN = '';
    initializeAnalytics();
    trackEvent('app_opened');
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.track).not.toHaveBeenCalled();
  });

  it('자동 수집과 Replay를 기본 중단하고 URL·입력·텍스트를 보호한다', () => {
    initializeAnalytics();
    initializeAnalytics();
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledWith(
      'test-project-token',
      expect.objectContaining({
        ip: false,
        autocapture: false,
        track_pageview: false,
        record_mask_all_inputs: true,
        record_mask_all_text: true,
        record_network: false,
        record_console: false,
        record_canvas: false,
        record_sessions_percent: 0,
        record_heatmap_data: false,
        property_blacklist: expect.arrayContaining([
          '$current_url',
          '$referrer',
          '$initial_referrer',
        ]),
      })
    );
    expect(sdk.register).toHaveBeenCalledWith({
      app: 'web',
      analytics_environment: 'test',
      device_id: 'test-device-id',
    });
  });

  it('WebView는 mobile 환경으로 공통 속성을 등록한다', () => {
    jest.mocked(isNativeApp).mockReturnValue(true);
    initializeAnalytics();
    expect(sdk.register).toHaveBeenCalledWith(expect.objectContaining({ app: 'mobile' }));
  });

  it('검증된 운영 이벤트와 화면·사용자 속성만 전송한다', () => {
    initializeAnalytics();
    trackEvent('app_opened');
    trackScreen('MAP_Main');
    setUserProperties({ total_record_count: 3, has_report: true });
    expect(sdk.track).toHaveBeenCalledWith('app_opened', {});
    expect(sdk.track).toHaveBeenCalledWith('screen_view', { screen_name: 'MAP_Main' });
    expect(sdk.people.set).toHaveBeenCalledWith({ total_record_count: 3, has_report: true });
    // @ts-expect-error 런타임에서도 추가 개인정보 속성을 차단한다.
    trackEvent('screen_view', { screen_name: 'MAP_Main', email: 'user@example.com' });
    // @ts-expect-error 사용자 프로필의 추가 필드도 차단한다.
    setUserProperties({ email: 'user@example.com' });
    expect(sdk.track).toHaveBeenCalledTimes(2);
    expect(sdk.people.set).toHaveBeenCalledTimes(1);
  });

  it('서버 식별자만 연결하고 로그아웃 시 초기화한다', () => {
    initializeAnalytics();
    identifyAnalyticsUser(123);
    identifyAnalyticsUser(NaN);
    resetAnalyticsUser();
    expect(sdk.identify).toHaveBeenCalledTimes(1);
    expect(sdk.identify).toHaveBeenCalledWith('123');
    expect(sdk.reset).toHaveBeenCalledTimes(1);
    expect(sdk.register).toHaveBeenCalledTimes(2);
  });

  it('SDK 오류가 서비스로 전파되지 않고 reset 실패 후에는 수집을 중단한다', () => {
    sdk.init.mockImplementationOnce(() => {
      throw new Error('SDK init');
    });
    initializeAnalytics();
    trackEvent('app_opened');
    expect(sdk.track).not.toHaveBeenCalled();
    initializeAnalytics();
    sdk.track.mockImplementationOnce(() => {
      throw new Error('SDK track');
    });
    trackEvent('app_opened');
    sdk.reset.mockImplementationOnce(() => {
      throw new Error('SDK reset');
    });
    resetAnalyticsUser();
    sdk.track.mockClear();
    trackEvent('app_opened');
    expect(sdk.track).not.toHaveBeenCalled();
  });
});
