import { StateView } from '@/shared/ui/state-view';

/** 리포트 영역의 조회 실패와 재시도 동작을 표시합니다. */
export default function ReportSectionFeedback({
  isError,
  onRetry,
}: {
  isError: boolean;
  onRetry: () => void;
}) {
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
