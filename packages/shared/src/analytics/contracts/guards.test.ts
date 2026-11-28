import { isAnalyticsUserProperties, isNativeAnalyticsEvent } from './guards';

const sessionId = 'a6ef01b2-c347-401a-9dbc-25d68dc77042';

describe('분석 이벤트 허용 목록', () => {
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

  it.each([
    'MAP_Main',
    'REC_ReceiptReview',
    'REP01',
    'REP02',
    'Account',
    'Login',
    'Onboarding',
    'Terms',
    'TermsDetail',
    'REC_Choose Sticker',
    'share screen',
  ])('합의한 분석 화면 이름 %s를 허용한다', (screenName) => {
    expect(
      isNativeAnalyticsEvent({ eventName: 'screen_view', properties: { screen_name: screenName } })
    ).toBe(true);
  });

  it.each([
    'home',
    'receipt_camera',
    'receipt_confirm',
    'AUTH_Login',
    '로그인',
    '온보딩',
    '로그인_서비스 이용약관_디폴트',
    '로그인_서비스 이용약관_상세보기',
    'rec_receiptscan',
  ])('초안 이름이나 임의로 바꾼 화면 이름 %s를 거부한다', (screenName) => {
    expect(
      isNativeAnalyticsEvent({
        eventName: 'screen_view',
        properties: { screen_name: screenName },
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
