import { isPastAnalyticsRecord } from './recordDate';

it('한국 시간의 이전 소비 날짜만 과거 기록으로 판단한다', () => {
  const now = new Date('2026-11-27T15:10:00Z'); // 한국 시간 11월 28일
  expect(isPastAnalyticsRecord('2026-11-27', now)).toBe(true);
  expect(isPastAnalyticsRecord('2026-11-28', now)).toBe(false);
  expect(isPastAnalyticsRecord('2026-11-29', now)).toBe(false);
  expect(isPastAnalyticsRecord('2026-02-30', now)).toBe(false);
  expect(isPastAnalyticsRecord(undefined, now)).toBe(false);
});
