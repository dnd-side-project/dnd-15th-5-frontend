import {
  getMonthlyReportBannerPlacement,
  getNextMonthlyReportBannerUpdate,
  mapMonthlyReportBanner,
} from './monthlyReportBanner';

const generatedAt = '2026-12-03T15:30:00+09:00';

describe('월간 리포트 배너 노출 정책', () => {
  it.each([
    ['2026-12-03T15:30:00+09:00', false, 'top'],
    ['2026-12-06T15:29:59.999+09:00', true, 'top'],
    ['2026-12-06T15:30:00+09:00', true, 'bottom'],
    ['2026-12-06T15:30:00+09:00', false, 'top'],
    ['2026-12-10T15:29:59.999+09:00', false, 'top'],
    ['2026-12-10T15:30:00+09:00', false, 'bottom'],
    ['2026-12-10T15:30:00+09:00', true, 'bottom'],
  ] as const)('%s 열람=%s이면 %s에 표시한다', (date, viewed, expected) => {
    expect(getMonthlyReportBannerPlacement(generatedAt, viewed, new Date(date))).toBe(expected);
  });

  it('UTC와 한국 시간으로 표기된 같은 생성 시각은 동일하게 처리한다', () => {
    const now = new Date('2026-12-06T06:30:00Z');
    expect(getMonthlyReportBannerPlacement(generatedAt, true, now)).toBe('bottom');
    expect(getMonthlyReportBannerPlacement('2026-12-03T06:30:00Z', true, now)).toBe('bottom');
  });

  it.each([undefined, '', 'invalid', '2026-12-03', '2026-12-03T15:30:00'])(
    '생성 시각 %s의 시간대를 추측하지 않고 작은 배너로 표시한다',
    (value) => {
      expect(getMonthlyReportBannerPlacement(value, false)).toBe('bottom');
    }
  );

  it.each(['2026-12-06T15:29:59+09:00', '2026-12-10T15:29:59+09:00'])(
    '실제 생성 시각의 정책 경계 직전에 갱신을 예약한다',
    (date) => {
      expect(getNextMonthlyReportBannerUpdate(generatedAt, new Date(date))).toBe(1000);
    }
  );

  it('다음 달에 서버 배너를 다시 조회하도록 예약한다', () => {
    expect(getNextMonthlyReportBannerUpdate(generatedAt, new Date(2026, 11, 31, 23, 59, 59))).toBe(
      1000
    );
  });
});

describe('mapMonthlyReportBanner', () => {
  it('지난달이 없으면 가장 최근에 생성된 이전 월로 연결한다', () => {
    // NOTE: Swagger 설명에는 null이 허용되지만 스키마에 nullable 선언이 누락되어 있습니다.
    const response = { previousMonthReport: null, latestAvailableYearMonth: '2026-10' } as never;
    expect(mapMonthlyReportBanner(response)).toEqual({
      placement: 'bottom',
      monthLabel: '10월',
      to: '/report/monthly-report?yearMonth=2026-10',
    });
  });

  it('생성된 리포트가 전혀 없는 계정은 배너를 숨긴다', () => {
    expect(
      mapMonthlyReportBanner({ previousMonthReport: null, latestAvailableYearMonth: null } as never)
    ).toBeUndefined();
    expect(mapMonthlyReportBanner(null)).toBeUndefined();
  });

  it('잘못된 연월로 링크를 만들지 않는다', () => {
    expect(mapMonthlyReportBanner({ latestAvailableYearMonth: '2026-13' })).toBeUndefined();
  });
});
