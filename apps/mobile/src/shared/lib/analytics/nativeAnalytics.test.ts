import { ANALYTICS_CAMPAIGNS, ANALYTICS_EVENTS } from '@chapchap/shared/analytics';

import {
  markNativeAnalyticsNotReady,
  markNativeAnalyticsReady,
  resetNativeAnalyticsForTest,
  subscribeNativeAnalytics,
  subscribeImmediateNativeAnalytics,
  trackNativeAnalyticsEvent,
} from './nativeAnalytics';

describe('nativeAnalytics', () => {
  beforeEach(() => resetNativeAnalyticsForTest());
  afterEach(() => resetNativeAnalyticsForTest());

  it.each([false, true])(
    '유입은 Firebase에만 보내고 WebView 준비 여부(%s)와 무관하게 Mixpanel에서 제외한다',
    (ready) => {
      const web = jest.fn();
      subscribeNativeAnalytics(web);
      if (ready) markNativeAnalyticsReady();
      trackNativeAnalyticsEvent('campaign_opened', ANALYTICS_CAMPAIGNS.qr_poster);
      const firebase = jest.fn();
      subscribeImmediateNativeAnalytics(firebase);
      expect(firebase.mock.calls[0][0]).toEqual({
        eventName: 'campaign_opened',
        properties: ANALYTICS_CAMPAIGNS.qr_poster,
      });
      trackNativeAnalyticsEvent('campaign_opened', ANALYTICS_CAMPAIGNS.instagram_story);
      expect(firebase).toHaveBeenCalledTimes(2);
      markNativeAnalyticsReady();
      expect(web).not.toHaveBeenCalled();
    }
  );

  it('WebView 준비 전 이벤트를 보관하고 준비 신호 뒤에 전달한다', () => {
    const listener = jest.fn();
    subscribeNativeAnalytics(listener);

    trackNativeAnalyticsEvent(ANALYTICS_EVENTS.screenViewed, { screen_name: 'REC_ReceiptScan' });
    expect(listener).not.toHaveBeenCalled();

    markNativeAnalyticsReady();
    expect(listener).toHaveBeenCalledWith({
      eventName: ANALYTICS_EVENTS.screenViewed,
      properties: { screen_name: 'REC_ReceiptScan' },
    });
  });

  it('새 문서를 로드하는 동안 발생한 이벤트도 다음 준비 신호까지 보관한다', () => {
    const listener = jest.fn();
    subscribeNativeAnalytics(listener);
    markNativeAnalyticsReady();
    markNativeAnalyticsNotReady();

    trackNativeAnalyticsEvent(ANALYTICS_EVENTS.recordStarted, {
      record_session_id: 'a6ef01b2-c347-401a-9dbc-25d68dc77042',
    });
    expect(listener).not.toHaveBeenCalled();

    markNativeAnalyticsReady();
    expect(listener).toHaveBeenCalledTimes(1);
  });
  it('개인정보가 포함된 이벤트는 대기 큐에도 저장하지 않는다', () => {
    const listener = jest.fn();
    subscribeNativeAnalytics(listener);
    trackNativeAnalyticsEvent('screen_view', {
      screen_name: 'MAP_Main',
      // @ts-expect-error 타입을 우회한 외부 속성도 실행 시점에 차단한다.
      email: 'private@example.com',
    });
    markNativeAnalyticsReady();
    expect(listener).not.toHaveBeenCalled();
  });

  it('WebView가 오래 준비되지 않아도 최신 100건만 보관한다', () => {
    trackNativeAnalyticsEvent('screen_view', { screen_name: 'REC_ReceiptScan' });
    for (let index = 0; index < 100; index += 1) trackNativeAnalyticsEvent('app_opened');
    const listener = jest.fn();
    subscribeNativeAnalytics(listener);
    markNativeAnalyticsReady();
    expect(listener).toHaveBeenCalledTimes(100);
    expect(listener).not.toHaveBeenCalledWith(
      expect.objectContaining({ eventName: 'screen_view' })
    );
  });
  it('웹 준비가 지연되거나 문서를 다시 로드해도 Firebase 경로는 즉시 한 번 수신한다', () => {
    trackNativeAnalyticsEvent('screen_view', { screen_name: 'REC_ReceiptScan' });
    const firebase = jest.fn();
    const web = jest.fn();
    subscribeImmediateNativeAnalytics(firebase);
    subscribeNativeAnalytics(web);
    expect(firebase).toHaveBeenCalledTimes(1);
    expect(web).not.toHaveBeenCalled();
    markNativeAnalyticsReady();
    markNativeAnalyticsNotReady();
    markNativeAnalyticsReady();
    expect(firebase).toHaveBeenCalledTimes(1);
    expect(web).toHaveBeenCalledTimes(1);
  });
});
