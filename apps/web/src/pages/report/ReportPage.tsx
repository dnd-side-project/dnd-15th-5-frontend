import {
  ReportCategoryDistribution,
  createFrequentShopListPath,
  ReportHeroSection,
  ReportLoyaltySummary,
  ReportLinkButton,
  ReportStickerCalendar,
  useCurrentReportQuery,
} from '@/features/report';
import {
  ReportFavoriteShopsLinkImage,
  ReportSpendingRecordLinkImage,
} from '@/shared/assets/images/report-page';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import { BOTTOM_TAB_BAR_HEIGHT_CSS } from '@/shared/layout/bottom-tab-bar';
import PageHeader from '@/shared/layout/page-header';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useVisibleAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import { StateView } from '@/shared/ui/state-view';

export default function ReportPage() {
  const { data: report, hasReportError, isPending, refetch } = useCurrentReportQuery();

  const analyticsRef = useVisibleAnalyticsScreen(
    ANALYTICS_SCREEN_NAMES.report,
    !isPending && !hasReportError
  );

  if (hasReportError) {
    return (
      <main className="min-h-screen-safe-bottom flex flex-col bg-primary-50 px-4">
        <PageHeader className="pb-3" title="리포트" />
        <div className="flex flex-1 items-center">
          <StateView
            actionLabel="다시 불러오기"
            description="잠시 후 다시 시도해주세요."
            headingAs="h2"
            onAction={() => void refetch()}
            title="리포트를 불러오지 못했어요"
            variant="error"
          />
        </div>
      </main>
    );
  }

  const { monthLabel } = report;

  return (
    <main ref={analyticsRef} aria-busy={isPending} className="overflow-hidden bg-primary-50 px-4">
      <PageHeader className="pb-3" title="리포트" />
      {isPending && (
        <span data-analytics-public="" className="sr-only" role="status">
          리포트를 불러오는 중입니다.
        </span>
      )}

      <div
        className="flex flex-col gap-5"
        style={{ paddingBottom: `calc(var(--spacing-page-bottom) + ${BOTTOM_TAB_BAR_HEIGHT_CSS})` }}
      >
        <ReportHeroSection to={ROUTE_PATHS.monthlyReport} monthLabel={monthLabel} />
        <ReportLoyaltySummary />

        <ReportStickerCalendar />

        <ReportCategoryDistribution />

        <div className="grid grid-cols-2 gap-4">
          <ReportLinkButton image={ReportSpendingRecordLinkImage} to={ROUTE_PATHS.spendingHistory}>
            소비 기록
            <br />
            보러가기
          </ReportLinkButton>
          <ReportLinkButton
            image={ReportFavoriteShopsLinkImage}
            to={createFrequentShopListPath('all')}
          >
            단골리스트
            <br />
            보러가기
          </ReportLinkButton>
        </div>
      </div>
    </main>
  );
}
