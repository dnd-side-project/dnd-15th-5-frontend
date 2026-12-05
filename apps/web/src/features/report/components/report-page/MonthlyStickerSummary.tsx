import { useId } from 'react';
import { Link } from 'react-router-dom';

import { ChevronRightIcon } from '@/shared/assets/icons';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import { cn } from '@/shared/lib/cn';

import { REPORT_PANEL_CLASS_NAME } from './reportPageStyles';

type MonthlyStickerSummaryProps = {
  additionalCount: number;
  emptyActionPath: string;
  stickers: readonly string[];
};

/** 이번 달 기록에서 획득한 스티커와 추가 개수를 보여줍니다. */
export default function MonthlyStickerSummary({
  additionalCount,
  emptyActionPath,
  stickers,
}: MonthlyStickerSummaryProps) {
  const countId = useId();
  if (stickers.length === 0) {
    return (
      <div
        data-analytics-public=""
        className={cn(
          REPORT_PANEL_CLASS_NAME,
          'flex min-h-25.25 py-7.5 flex-col items-center justify-center gap-2 text-center'
        )}
      >
        <p className="text-body-02-semibold text-neutral-600">아직 받은 스티커가 없어요</p>
        <Link
          data-analytics-public=""
          className="inline-flex items-center text-caption-01-medium text-neutral-500 focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:outline-none"
          to={emptyActionPath}
        >
          소비 기록 작성하러가기
          <ChevronRightIcon aria-hidden className="size-3 text-neutral-400" />
        </Link>
      </div>
    );
  }

  return (
    <div
      className={cn(REPORT_PANEL_CLASS_NAME, 'flex min-h-25.25 items-center justify-center p-4')}
    >
      <div className="flex w-full items-center gap-2">
        <div
          className={cn(
            'flex min-w-0 flex-1 items-center',
            stickers.length >= 5 ? 'justify-between' : 'justify-start gap-0.75'
          )}
        >
          {stickers.map((src, index) => (
            <img
              alt=""
              className="aspect-square w-13.75 min-w-0 object-contain"
              key={`${src}-${index}`}
              src={src}
            />
          ))}
        </div>
        {additionalCount > 0 && (
          <Link
            data-analytics-public=""
            data-analytics-private=""
            aria-label="추가 스티커 모두 보기"
            aria-describedby={countId}
            className="flex size-8.75 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-label-01-medium text-neutral-500 outline-none focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-1"
            to={ROUTE_PATHS.monthlyRecordList}
          >
            <span data-analytics-public="">+</span>
            <span id={countId} data-analytics-public="">
              {additionalCount}
              <span className="sr-only">개</span>
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}
