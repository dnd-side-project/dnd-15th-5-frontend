import {
  ReportCategoryDistribution,
  createFrequentShopListPath,
  ReportHeroSection,
  ReportSummaryHighlight,
  ReportLinkButton,
  ReportStickerCalendar,
} from '@/features/report';
import {
  ReportFavoriteShopsLinkImage,
  ReportSpendingRecordLinkImage,
} from '@/shared/assets/images/report-page';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import { BOTTOM_TAB_BAR_HEIGHT_CSS } from '@/shared/layout/bottom-tab-bar';
import PageHeader from '@/shared/layout/page-header';

export default function ReportPage() {
  const monthLabel = `${new Date().getMonth() + 1}월`;

  return (
    <main className="overflow-hidden bg-primary-50 px-4">
      <PageHeader className="pb-3" title="리포트" />

      <div
        className="flex flex-col gap-5"
        style={{ paddingBottom: `calc(var(--spacing-page-bottom) + ${BOTTOM_TAB_BAR_HEIGHT_CSS})` }}
      >
        <ReportHeroSection to={ROUTE_PATHS.monthlyReport} monthLabel={monthLabel} />
        <ReportSummaryHighlight />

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
