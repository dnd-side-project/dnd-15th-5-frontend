import { useGetSummaryHighlight } from '@/features/report/apis/queries';
import { ReportLoyaltyRankingImage } from '@/shared/assets/images/report-page';

import ReportSectionFeedback from './ReportSectionFeedback';

/** 서버가 선정한 방문 기록 핵심 요약을 표시합니다. */
export default function ReportSummaryHighlight() {
  const { data, isPending, isError, refetch } = useGetSummaryHighlight();
  const summary = data?.data;

  return (
    <section aria-label="방문 기록 요약" className="rounded-16 bg-neutral-00 px-3 py-4">
      <ReportSectionFeedback
        isPending={isPending}
        isError={isError && !data}
        onRetry={() => void refetch()}
      />
      {!isPending && !(isError && !data) && (
        <>
          <div className="flex items-center gap-4">
            <img
              alt=""
              aria-hidden
              className="h-10 shrink-0 object-contain"
              src={ReportLoyaltyRankingImage}
            />
            <p className="text-body-01-semibold text-neutral-700">
              {summary?.mainCopy || '기록을 쌓고 나의 소비 특징을 발견해 보세요.'}
            </p>
          </div>
          {summary?.subCopy && (
            <p className="mt-3 flex min-h-9 items-center justify-center rounded-08 bg-neutral-100 px-2 py-2 text-center text-caption-01-medium text-neutral-600">
              {summary.subCopy}
            </p>
          )}
        </>
      )}
    </section>
  );
}
