import { useRef } from 'react';

import type { ReportDailyRecord } from '@/features/report/types';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import { useFocusTrap } from '@/shared/hooks/useFocusTrap';
import { useBottomTabBarFocusLock } from '@/shared/layout/bottom-tab-bar';
import { BottomSheet } from '@/shared/ui/bottom-sheet';
import { StateView } from '@/shared/ui/state-view';
import { formatDateLabel, formatDottedDate } from '@/shared/utils/formatDate';

type ReportDailyRecordsSheetProps = {
  date: Date;
  records: readonly ReportDailyRecord[];
  onClose: () => void;
};

/**
 * 달력에서 고른 날짜의 소비 기록을 바텀시트로 보여줍니다.
 * 디자인상 배경 딤 없이 달력 위에 띄우는 비모달 시트라 뒤의 달력을 계속 스크롤하고 눌러 날짜를 바꿀 수 있습니다.
 * 핸들 탭·Escape·아래로 당기기로 닫습니다.
 */
export default function ReportDailyRecordsSheet({
  date,
  records,
  onClose,
}: ReportDailyRecordsSheetProps) {
  const dateLabel = formatDateLabel(date);
  const sheetRef = useRef<HTMLDivElement>(null);

  useBottomTabBarFocusLock();

  useFocusTrap(sheetRef, {
    initialFocusSelector: '[data-daily-records-content]',
    onEscape: onClose,
    captureOutsideFocus: false,
    restoreFocus: false,
  });

  return (
    <div className="fixed z-dialog">
      <BottomSheet
        rootRef={sheetRef}
        snapPoint="medium"
        snapPoints={['hidden', 'medium']}
        onSnapPointChange={(point) => {
          if (point === 'hidden') onClose();
        }}
        onHandleClick={onClose}
        onContentPullDown={onClose}
      >
        <section
          data-analytics-public=""
          data-analytics-private=""
          role="dialog"
          aria-label={`${dateLabel} 소비 기록`}
          className="flex min-h-full flex-col"
          tabIndex={-1}
          data-daily-records-content=""
        >
          <h2 className="mb-4 text-title-02-semibold text-neutral-700">{dateLabel}</h2>
          {records.length > 0 ? (
            <ul className="flex flex-col gap-2.5">
              {records.map(({ image, shopName, category, visitLabel }) => (
                <li
                  key={shopName}
                  className="flex items-center gap-3 rounded-16 bg-primary-50 p-2.5"
                >
                  <img alt="" src={image} className="size-12 shrink-0 object-contain" />
                  <div className="min-w-0 flex-1">
                    <p className="text-body-01-semibold text-neutral-700">{shopName}</p>
                    <p className="mt-0.75 text-caption-01-regular text-neutral-500">
                      {formatDottedDate(date)} · 오전 · {category}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-08 bg-primary-100 px-2 py-1 text-card-body-01-medium text-primary-500">
                    {visitLabel}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <StateView
              className="my-auto"
              variant="empty"
              headingAs="h3"
              title="아직 기록이 없어요"
              actionLabel="소비 기록 작성하기"
              to={ROUTE_PATHS.record}
            />
          )}
        </section>
      </BottomSheet>
    </div>
  );
}
