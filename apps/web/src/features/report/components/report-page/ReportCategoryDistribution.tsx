import { useId, useState } from 'react';

import { useGetCategoryDistribution } from '@/features/report/apis/queries';
import { REPORT_CATEGORY_COLOR_CLASS_NAMES } from '@/features/report/constants';
import { ChevronUpIcon } from '@/shared/assets/icons';
import { cn } from '@/shared/lib/cn';

import ReportSectionFeedback from './ReportSectionFeedback';

import type { SpendingCategory } from '@chapchap/shared/common/types';

/** 최근 한 달의 실제 카테고리 비율과 방문 횟수를 표시합니다. */
export default function ReportCategoryDistribution() {
  const { data, isPending, isError, refetch } = useGetCategoryDistribution();
  const categories = (data?.data?.categories ?? []).map((item) => ({
    name: item.category || '기타',
    percentage: item.percentage ?? 0,
    count: item.count ?? 0,
  }));
  const detailsId = useId();
  const [isExpanded, setIsExpanded] = useState(false);
  const visibleCategories = isExpanded ? categories : categories.slice(0, 4);

  return (
    <section className="rounded-16 bg-neutral-00 px-3 py-4" aria-label="카테고리 분포도">
      <h2 className="text-body-01-semibold text-neutral-700">카테고리 분포도</h2>
      <ReportSectionFeedback
        isPending={isPending}
        isError={isError && !data}
        onRetry={() => void refetch()}
      />
      {!isPending && !(isError && !data) && categories.length === 0 && (
        <p className="mt-4 text-body-02-regular text-neutral-500">아직 기록이 없어요</p>
      )}
      {categories.length > 0 && (
        <>
          <div
            className="mt-5.5 flex h-5.5 overflow-hidden rounded-full"
            role="img"
            aria-label={categories
              .map(({ name, percentage }) => `${name} ${percentage}%`)
              .join(', ')}
          >
            {categories.map(({ name, percentage }) => (
              <span
                key={name}
                className={cn(
                  REPORT_CATEGORY_COLOR_CLASS_NAMES[name as SpendingCategory] ??
                    REPORT_CATEGORY_COLOR_CLASS_NAMES.기타,
                  'border-r border-neutral-00 last:border-r-0'
                )}
                style={{ flex: percentage }}
              />
            ))}
          </div>
          <ul id={detailsId} className="mt-6 flex flex-col gap-3">
            {visibleCategories.map(({ name, percentage, count }) => (
              <li key={name} className="flex items-center gap-3">
                <span
                  aria-hidden
                  className={cn(
                    'size-2.5 shrink-0 rounded-full',
                    REPORT_CATEGORY_COLOR_CLASS_NAMES[name as SpendingCategory] ??
                      REPORT_CATEGORY_COLOR_CLASS_NAMES.기타
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-body-02-semibold text-neutral-600">
                    {name} {percentage}%
                  </p>
                </div>
                <span className="text-body-02-semibold text-neutral-700">{count}회</span>
              </li>
            ))}
          </ul>
          {categories.length > 4 && (
            <div className="relative mt-4 h-1.25">
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={detailsId}
                aria-label={isExpanded ? '카테고리 접기' : '카테고리 전체 보기'}
                onClick={() => setIsExpanded((value) => !value)}
                className="absolute top-1/2 left-1/2 flex w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center py-4 text-neutral-500 focus-visible:outline-2 focus-visible:outline-primary-500"
              >
                <ChevronUpIcon aria-hidden className={cn('h-2', !isExpanded && 'rotate-180')} />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
