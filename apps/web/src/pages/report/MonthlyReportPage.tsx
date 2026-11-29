import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useGetMyAccount } from '@/features/my-page';
import {
  CategoryChart,
  MonthlyReportDetailsSkeleton,
  MonthlyReportHeader,
  MonthlyReportUnavailableCard,
  ReportActivitySummary,
  ReportMyPlace,
  ReportPreferenceSection,
  ReportShareSheet,
  ReportTopShops,
  WeekdaySpendingChart,
  useKakaoReportShare,
  useMonthlyReport,
} from '@/features/report';
import type { ReportPreferenceSectionNavigation } from '@/features/report';
import { ANALYTICS_EVENTS, trackEvent, ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import {
  useAnalyticsImpression,
  useVisibleAnalyticsScreen,
} from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import type { YearMonth } from '@/shared/types/yearMonth';
import { StateView } from '@/shared/ui/state-view';
import { formatYearMonth } from '@/shared/utils/yearMonth';

type PreviewMonth = {
  baseMonthId: string;
  month: YearMonth;
};

/** 선택한 월의 상세 리포트를 보여주는 페이지입니다. */
export default function MonthlyReportPage() {
  const navigate = useNavigate();
  const kakaoThumbnailRef = useRef<HTMLDivElement>(null);
  const preferenceCardNavigationRef = useRef<ReportPreferenceSectionNavigation>(null);
  const [previewMonth, setPreviewMonth] = useState<PreviewMonth | null>(null);
  const accountQuery = useGetMyAccount();
  const {
    captureRef,
    downloadImage,
    handleCardTransitionChange,
    handleCurrentReportSelect: selectCurrentReport,
    handleNewerMonth: selectNewerMonth,
    handleOlderMonth: selectOlderMonth,
    handleMonthPickerClose,
    handleMonthPickerOpen,
    handleMonthSelect: selectMonth,
    handlePreferenceCardFlip,
    handleReportCardSelect: selectReportCard,
    handleShareSheetClose,
    handleShareSheetOpen,
    hasNewerMonth,
    hasOlderMonth,
    hasReportError,
    isCardFlipped,
    isDownloading,
    isMonthPickerOpen,
    isPending,
    isReportContentLoading,
    isShareSheetOpen,
    refetch,
    report,
    reportCards,
    selectableMonths,
    selectedCardIndex,
    selectedMonth,
  } = useMonthlyReport();
  const nickname = accountQuery.data?.data?.nickname?.trim() || '찹찹 사용자';
  const { isKakaoShareReady, isPreparingKakaoShare, isSharing, shareToKakao } = useKakaoReportShare(
    {
      captureRef: kakaoThumbnailRef,
      isEnabled: isShareSheetOpen,
      nickname,
      onShared: handleShareSheetClose,
      selectedMonth,
    }
  );

  const handleOlderReportMonth = () => {
    if (preferenceCardNavigationRef.current?.showOlderMonth()) return;

    setPreviewMonth(null);
    selectOlderMonth();
  };

  const handleNewerReportMonth = () => {
    if (preferenceCardNavigationRef.current?.showNewerMonth()) return;

    setPreviewMonth(null);
    selectNewerMonth();
  };

  const handleMonthSelect = (month: YearMonth) => {
    setPreviewMonth(null);
    selectMonth(month);
  };

  const handleReportCardSelect = (index: number) => {
    setPreviewMonth(null);
    selectReportCard(index);
  };

  const handleCurrentReportSelect = () => {
    setPreviewMonth(null);
    selectCurrentReport();
  };

  const handleReportCardPreview = (index: number) => {
    const card = reportCards[index];
    if (!card) return;

    setPreviewMonth({
      baseMonthId: formatYearMonth(selectedMonth),
      month: card.month,
    });
  };

  const displayedMonth =
    previewMonth?.baseMonthId === formatYearMonth(selectedMonth)
      ? previewMonth.month
      : selectedMonth;

  const reportAnalyticsRef = useAnalyticsImpression(
    () => {
      if (report?.recordCount !== undefined)
        trackEvent(ANALYTICS_EVENTS.reportViewed, {
          report_month: formatYearMonth(report.month),
          record_count: report.recordCount,
        });
    },
    Boolean(
      report && report.recordCount !== undefined && !isReportContentLoading && !hasReportError
    ),
    report ? formatYearMonth(report.month) : ''
  );
  const selectedTaste = reportCards[selectedCardIndex];
  const tasteType =
    selectedTaste && !selectedTaste.isUnavailable ? selectedTaste.analyticsTasteType : undefined;
  const tasteAnalyticsRef = useAnalyticsImpression(
    () => {
      if (tasteType) trackEvent(ANALYTICS_EVENTS.tasteCardViewed, { taste_type: tasteType });
    },
    Boolean(tasteType && !isReportContentLoading && !hasReportError),
    selectedTaste?.id ?? ''
  );
  const analyticsRef = useVisibleAnalyticsScreen(
    ANALYTICS_SCREEN_NAMES.monthlyReport,
    !isReportContentLoading && !hasReportError
  );

  if (hasReportError) {
    return (
      <main className="min-h-screen-safe-bottom flex items-center px-4">
        <StateView
          actionLabel="다시 불러오기"
          description="잠시 후 다시 시도해주세요."
          headingAs="h1"
          onAction={() => void refetch()}
          title="월간 리포트를 불러오지 못했어요"
          variant="error"
        />
      </main>
    );
  }

  return (
    <main
      ref={analyticsRef}
      aria-busy={isReportContentLoading}
      className="relative overflow-hidden bg-neutral-00 pb-10"
    >
      {isReportContentLoading && (
        <span data-analytics-public="" className="sr-only" role="status">
          월간 리포트를 불러오는 중입니다.
        </span>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-147.25 bg-monthly-report-hero" />

      <div
        ref={reportAnalyticsRef}
        className={`relative pt-4 ${isPending && !report ? 'min-h-147.25' : ''}`}
      >
        <MonthlyReportHeader
          hasNewerMonth={hasNewerMonth}
          hasOlderMonth={hasOlderMonth}
          isMonthPickerOpen={isMonthPickerOpen}
          onBack={() => navigate(-1)}
          onMonthPickerClose={handleMonthPickerClose}
          onMonthPickerOpen={handleMonthPickerOpen}
          onMonthSelect={handleMonthSelect}
          onNewerMonth={handleNewerReportMonth}
          onOlderMonth={handleOlderReportMonth}
          selectableMonths={selectableMonths}
          selectedMonth={displayedMonth}
        />
        {reportCards.length > 0 && (
          <div ref={tasteAnalyticsRef}>
            <ReportPreferenceSection
              cards={reportCards}
              captureRef={captureRef}
              isCurrentReportActionVisible={hasNewerMonth}
              isFlipped={isCardFlipped}
              navigationRef={preferenceCardNavigationRef}
              nickname={nickname}
              onCardPreview={handleReportCardPreview}
              onCardSelect={handleReportCardSelect}
              onCardTransitionChange={handleCardTransitionChange}
              onFlip={handlePreferenceCardFlip}
              onShare={() => {
                trackEvent(ANALYTICS_EVENTS.shareClicked, { content_type: 'taste_card' });
                handleShareSheetOpen();
              }}
              onViewCurrentReport={handleCurrentReportSelect}
              selectedCardIndex={selectedCardIndex}
              thumbnailCaptureRef={kakaoThumbnailRef}
            />
          </div>
        )}
        {!isPending && !report && (
          <div className="mt-4.5 flex flex-col items-center">
            {reportCards.length === 0 && (
              <MonthlyReportUnavailableCard
                isActionVisible={hasNewerMonth}
                onViewCurrentReport={handleCurrentReportSelect}
                selectedMonth={selectedMonth}
              />
            )}
            {/* NOTE: 개발용 리포트 생성 버튼은 배포 전까지 노출하지 않는다. */}
            {/* <MonthlyReportEmptyState selectedMonth={selectedMonth} /> */}
          </div>
        )}
      </div>

      {report ? (
        <>
          <div className="relative mt-5.75 h-3 bg-neutral-200" />

          {isReportContentLoading ? (
            <MonthlyReportDetailsSkeleton />
          ) : (
            <>
              <div className="relative flex flex-col gap-13.75 px-4.25 pt-10">
                <ReportActivitySummary items={report.summary} />
                <ReportTopShops shops={report.shops} />
                <ReportMyPlace districts={report.districts} />
                <CategoryChart categories={report.categories} />
                <WeekdaySpendingChart
                  insight={report.weekdayInsight}
                  items={report.weekdaySpending}
                />

                <button
                  className="mx-auto flex items-center gap-1 text-body-02-medium text-neutral-500"
                  onClick={() => window.scrollTo({ behavior: 'smooth', top: 0 })}
                  type="button"
                >
                  <span aria-hidden>⌃</span> 맨위로
                </button>
              </div>

              <ReportShareSheet
                isDownloading={isDownloading}
                isKakaoShareReady={isKakaoShareReady}
                isPreparingKakaoShare={isPreparingKakaoShare}
                isSharing={isSharing}
                isOpen={isShareSheetOpen}
                onClose={handleShareSheetClose}
                onDownload={downloadImage}
                onKakaoShare={shareToKakao}
              />
            </>
          )}
        </>
      ) : null}
    </main>
  );
}
