import type { ReportBannerResponse } from '@/features/report/apis/dto';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import { YEAR_MONTH_SEARCH_PARAM } from '@/shared/constants/searchParams';
import { formatYearMonth, parseYearMonth } from '@/shared/utils/yearMonth';

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const MINIMUM_TOP_DAYS = 3;
const MAXIMUM_TOP_DAYS = 7;

const parseGeneratedAt = (value: string | undefined) =>
  value && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? Date.parse(value) : NaN;

/** 서버의 실제 생성 시각부터 72시간·168시간 경과 여부를 판단합니다. */
export const getMonthlyReportBannerPlacement = (
  generatedAt: string | undefined,
  hasViewed: boolean | undefined,
  now = new Date()
): 'top' | 'bottom' => {
  const generatedTime = parseGeneratedAt(generatedAt);
  // NOTE: 생성 시각이 누락되거나 유효하지 않으면 상단 유지 기간을 추측하지 않습니다.
  if (!Number.isFinite(generatedTime)) return 'bottom';
  const elapsed = now.getTime() - generatedTime;
  if (elapsed < MINIMUM_TOP_DAYS * DAY_MILLISECONDS) return 'top';
  return hasViewed || elapsed >= MAXIMUM_TOP_DAYS * DAY_MILLISECONDS ? 'bottom' : 'top';
};

/** 지난달 리포트가 없으면 가장 최근에 생성된 리포트로 하단 진입점을 제공합니다. */
export const mapMonthlyReportBanner = (
  data: ReportBannerResponse | null | undefined,
  now = new Date()
) => {
  const previousReport = data?.previousMonthReport;
  const previousMonth =
    previousReport?.reportId != null ? parseYearMonth(previousReport.yearMonth) : null;
  const month = previousMonth ?? parseYearMonth(data?.latestAvailableYearMonth);
  if (!month) return undefined;

  return {
    monthLabel: `${month.month}월`,
    placement: previousMonth
      ? getMonthlyReportBannerPlacement(previousReport?.generatedAt, previousReport?.isViewed, now)
      : ('bottom' as const),
    to: `${ROUTE_PATHS.monthlyReport}?${YEAR_MONTH_SEARCH_PARAM}=${formatYearMonth(month)}`,
  };
};

/** 실제 생성 시각의 정책 경계와 월 전환 시점에 다시 계산하며, 최대 하루마다 서버를 확인합니다. */
export const getNextMonthlyReportBannerUpdate = (generatedAt: string | undefined, now: Date) => {
  const generatedTime = parseGeneratedAt(generatedAt);
  const nowTime = now.getTime();
  const boundaries = [
    generatedTime + MINIMUM_TOP_DAYS * DAY_MILLISECONDS,
    generatedTime + MAXIMUM_TOP_DAYS * DAY_MILLISECONDS,
    new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime(),
  ].filter((time) => Number.isFinite(time) && time > nowTime);
  return Math.min(...boundaries.map((time) => time - nowTime), DAY_MILLISECONDS);
};
