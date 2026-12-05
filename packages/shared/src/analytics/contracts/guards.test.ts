import { isAnalyticsUserProperties, isNativeAnalyticsEvent } from './guards';

const sessionId = 'a6ef01b2-c347-401a-9dbc-25d68dc77042';

describe('분석 이벤트 허용 목록', () => {
  it('과거 기록 보유 확인은 날짜와 boolean만 허용한다', () => {
    const event = {
      eventName: 'record_eligibility_checked',
      properties: {
        eligibility_date: '2026-11-30',
        has_past_record: true,
      },
    };
    expect(isNativeAnalyticsEvent(event)).toBe(true);
    expect(
      isNativeAnalyticsEvent({
        ...event,
        properties: { ...event.properties, has_past_record: false },
      })
    ).toBe(true);
    for (const properties of [
      { ...event.properties, eligibility_date: '2026-02-30' },
      { ...event.properties, has_past_record: 'true' },
      { ...event.properties, place_name: '사용자 장소' },
      { eligibility_date: '2026-11-30' },
    ])
      expect(isNativeAnalyticsEvent({ ...event, properties })).toBe(false);
  });
  it('운영 이벤트의 필수 속성과 허용값을 검사한다', () => {
    expect(
      isNativeAnalyticsEvent({
        eventName: 'record_completed',
        properties: {
          record_session_id: sessionId,
          method: 'receipt',
          sticker_type: 'basic',
          duration_sec: 12.5,
        },
      })
    ).toBe(true);
    expect(isNativeAnalyticsEvent({ eventName: 'app_opened' })).toBe(true);
    expect(isNativeAnalyticsEvent({ eventName: 'record_started' })).toBe(false);
    expect(
      isNativeAnalyticsEvent({
        eventName: 'record_started',
        properties: { record_session_id: 'user@example.com' },
      })
    ).toBe(false);
  });

  it.each(['Screen Viewed', 'Step Attempted', 'UT Task Completed', '__proto__', 'toString'])(
    '제거된 UT·알 수 없는 이벤트 %s를 거부한다',
    (eventName) => {
      expect(isNativeAnalyticsEvent({ eventName })).toBe(false);
    }
  );

  it('추가 개인정보 속성과 허용되지 않은 코드·수치를 거부한다', () => {
    expect(
      isNativeAnalyticsEvent({
        eventName: 'screen_view',
        properties: { screen_name: 'MAP_Main', email: 'user@example.com' },
      })
    ).toBe(false);
    expect(
      isNativeAnalyticsEvent({
        eventName: 'screen_view',
        properties: { screen_name: '/home/private-id' },
      })
    ).toBe(false);
    for (const duration of [NaN, Infinity, -1]) {
      expect(
        isNativeAnalyticsEvent({
          eventName: 'record_cancelled',
          properties: { record_session_id: sessionId, step: 'form', duration_sec: duration },
        })
      ).toBe(false);
    }
    expect(
      isNativeAnalyticsEvent({
        eventName: 'report_viewed',
        properties: { report_month: '2026-13', record_count: 1.5 },
      })
    ).toBe(false);
    expect(isNativeAnalyticsEvent({ eventName: 'app_opened', properties: null })).toBe(false);
    expect(isNativeAnalyticsEvent({ eventName: 'app_opened', email: 'user@example.com' })).toBe(
      false
    );
    expect(
      isNativeAnalyticsEvent({
        eventName: 'screen_view',
        properties: { screen_name: { value: 'home' } },
      })
    ).toBe(false);
  });

  it('아직 코드가 정의되지 않은 취향 유형은 수집하지 않는다', () => {
    expect(
      isNativeAnalyticsEvent({
        eventName: 'taste_card_viewed',
        properties: { taste_type: 'free text' },
      })
    ).toBe(false);
  });
});

describe('사용자 속성 허용 목록', () => {
  it('가입일·누적 기록 수·리포트 여부만 허용한다', () => {
    expect(
      isAnalyticsUserProperties({
        signup_date: '2026-11-27',
        total_record_count: 3,
        has_report: false,
      })
    ).toBe(true);
    expect(isAnalyticsUserProperties({ email: 'user@example.com' })).toBe(false);
    expect(isAnalyticsUserProperties({ signup_date: '2026-02-30' })).toBe(false);
    expect(isAnalyticsUserProperties({ total_record_count: -1 })).toBe(false);
    expect(isAnalyticsUserProperties({ total_record_count: Infinity })).toBe(false);
  });
});
