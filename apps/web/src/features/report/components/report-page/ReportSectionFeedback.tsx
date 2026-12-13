import { StateView } from '@/shared/ui/state-view';

/** 리포트 영역의 최초 로딩과 조회 실패를 표시합니다. */
export default function ReportSectionFeedback({
  isPending,
  isError,
  onRetry,
}: {
  isPending?: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  if (isPending) {
    return (
      <p role="status" className="py-4 text-body-02-regular text-neutral-500">
        불러오는 중입니다.
      </p>
    );
  }
  if (isError) {
    return (
      <StateView
        variant="error"
        headingAs="h3"
        title="리포트를 불러오지 못했어요"
        actionLabel="다시 불러오기"
        onAction={onRetry}
      />
    );
  }
  return null;
}
