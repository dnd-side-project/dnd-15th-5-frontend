import type { YearMonth } from '@/shared/types/yearMonth';

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const MINIMUM_TOP_DAYS = 3;
const MAXIMUM_TOP_DAYS = 7;

/** 생성일은 대상 월의 다음 달 1일로 간주합니다. 실제 생성일 API가 생기면 이 기준을 교체합니다. */
export const getMonthlyReportBannerPlacement = (
  month: YearMonth,
  hasViewed: boolean,
  now = new Date()
): 'top' | 'bottom' => {
  const generatedAt = new Date(month.year, month.month, 1);
  const elapsed = now.getTime() - generatedAt.getTime();
  if (elapsed < MINIMUM_TOP_DAYS * DAY_MILLISECONDS) return 'top';
  return hasViewed || elapsed >= MAXIMUM_TOP_DAYS * DAY_MILLISECONDS ? 'bottom' : 'top';
};

/** 화면을 계속 열어둔 경우에도 3일·7일 경계와 다음 달에 배너 정책을 다시 계산합니다. */
export const getNextMonthlyReportBannerUpdate = (now: Date) => {
  const year = now.getFullYear();
  const month = now.getMonth();
  const boundaries = [
    new Date(year, month, 4),
    new Date(year, month, 8),
    new Date(year, month + 1, 1),
  ];
  const nextBoundary = boundaries.find((date) => date.getTime() > now.getTime())!;
  return Math.min(nextBoundary.getTime() - now.getTime(), DAY_MILLISECONDS);
};
