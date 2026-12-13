import { useGetSummaryHighlight } from '@/features/report/apis/queries';
import { ReportLoyaltyRankingImage } from '@/shared/assets/images/report-page';
import { Skeleton } from '@/shared/ui/skeleton';

import ReportSectionFeedback from './ReportSectionFeedback';

function ReportSummaryHighlightSkeleton() {
  return (
    <div role="status" className="min-w-0 flex-1">
      <span className="sr-only">방문 기록 요약을 불러오는 중이에요</span>
      <Skeleton className="h-5 w-3/5" />
    </div>
  );
}

/** 서버가 선정한 방문 기록 핵심 요약을 표시합니다. */
export default function ReportSummaryHighlight() {
  const { data, isPending, isError, refetch } = useGetSummaryHighlight();
  const summary = data?.data;
  const hasError = isError && !data;

  return (
    <section aria-label="방문 기록 요약" className="min-h-30 rounded-16 bg-neutral-00 px-3 py-4">
      <ReportSectionFeedback isError={hasError} onRetry={() => void refetch()} />
      {!hasError && (
        <>
          <div className="flex items-center gap-4">
            <img
              alt=""
              aria-hidden
              className="h-10 w-15 shrink-0 object-contain"
              src={ReportLoyaltyRankingImage}
            />
            {isPending ? (
              <ReportSummaryHighlightSkeleton />
            ) : (
              <p className="text-body-01-semibold text-neutral-700">
                {summary?.mainCopy || '기록을 쌓고 나의 소비 특징을 발견해 보세요.'}
              </p>
            )}
          </div>
          {(isPending || summary?.subCopy) && (
            <p className="mt-3 flex min-h-9 items-center justify-center rounded-08 bg-neutral-100 px-2 py-2 text-center text-caption-01-medium text-neutral-600">
              {isPending ? <Skeleton as="span" className="h-3 w-3/5" /> : summary?.subCopy}
            </p>
          )}
        </>
      )}
    </section>
  );
}
