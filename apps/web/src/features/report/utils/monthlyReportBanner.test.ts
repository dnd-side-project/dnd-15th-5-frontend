import {
  getMonthlyReportBannerPlacement,
  getNextMonthlyReportBannerUpdate,
} from './monthlyReportBanner';

const month = { year: 2026, month: 9 };

describe('월간 리포트 배너 노출 정책', () => {
  it.each([
    ['2026-10-01T00:00:00', false, 'top'],
    ['2026-10-01T00:00:00', true, 'top'],
    ['2026-10-03T23:59:59.999', true, 'top'],
    ['2026-10-04T00:00:00', true, 'bottom'],
    ['2026-10-04T00:00:00', false, 'top'],
    ['2026-10-07T23:59:59.999', false, 'top'],
    ['2026-10-08T00:00:00', false, 'bottom'],
    ['2026-10-08T00:00:00', true, 'bottom'],
  ] as const)('%s 열람=%s이면 %s에 표시한다', (date, viewed, expected) => {
    expect(getMonthlyReportBannerPlacement(month, viewed, new Date(date))).toBe(expected);
  });

  it('12월 리포트의 생성일을 다음 해 1월 1일로 계산한다', () => {
    expect(
      getMonthlyReportBannerPlacement({ year: 2025, month: 12 }, true, new Date(2026, 0, 3))
    ).toBe('top');
    expect(
      getMonthlyReportBannerPlacement({ year: 2025, month: 12 }, true, new Date(2026, 0, 4))
    ).toBe('bottom');
  });

  it.each(['2026-10-03T23:59:59', '2026-10-07T23:59:59', '2026-10-31T23:59:59'])(
    '%s에서 다음 정책 경계까지의 시간을 계산한다',
    (date) => {
      expect(getNextMonthlyReportBannerUpdate(new Date(date))).toBe(1000);
    }
  );
});
