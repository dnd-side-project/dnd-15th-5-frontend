import { isBridgeEvent } from '../../bridge/guards';
import { isAnalyticsCommand } from '../contracts/guards';

import { toGoogleAnalyticsEvent } from './googleAnalyticsMapping';

describe('GA 이벤트·브릿지 계약', () => {
  it('자동 앱 이벤트를 수동으로 중복 전송하지 않는다', () => {
    expect(toGoogleAnalyticsEvent({ eventName: 'app_opened' })).toBeNull();
    expect(toGoogleAnalyticsEvent({ eventName: 'signup_completed' })).toEqual({ name: 'sign_up' });
    expect(
      toGoogleAnalyticsEvent({ eventName: 'share_clicked', properties: { content_type: 'report' } })
    ).toEqual({ name: 'share', parameters: { content_type: 'report' } });
  });
  it('Mixpanel 조회율 분모 이벤트를 GA로 보내지 않는다', () => {
    expect(
      toGoogleAnalyticsEvent({
        eventName: 'record_eligibility_checked',
        properties: { eligibility_date: '2026-11-30', has_past_record: true },
      })
    ).toBeNull();
  });
  it('신뢰된 origin 이후에도 명령 속성을 별도로 검증한다', () => {
    expect(
      isBridgeEvent({
        kind: 'event',
        type: 'analyticsCommand',
        payload: {
          action: 'track',
          event: { eventName: 'screen_view', properties: { screen_name: 'MAP_Main' } },
        },
      })
    ).toBe(true);
    expect(isAnalyticsCommand({ action: 'identify', userId: 'private@example.com' })).toBe(false);
    expect(isAnalyticsCommand({ action: 'identify', userId: 123, token: 'private' })).toBe(false);
    expect(
      isAnalyticsCommand({
        action: 'track',
        event: { eventName: 'screen_view', properties: { screen_name: 'MAP_Main', latitude: 37 } },
      })
    ).toBe(false);
    expect(isAnalyticsCommand({ action: 'reset' })).toBe(true);
  });
});
