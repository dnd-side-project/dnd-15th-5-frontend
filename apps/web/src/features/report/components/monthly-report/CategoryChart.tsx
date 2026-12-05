import { useId } from 'react';

import { REPORT_CATEGORY_COLOR_CLASS_NAMES } from '@/features/report/constants';
import type { MonthlyReportCategory } from '@/features/report/types';

import ReportChartTooltip from './ReportChartTooltip';
import ReportSectionTitle from './ReportSectionTitle';

type CategoryChartProps = {
  categories: readonly MonthlyReportCategory[];
};

/** 월간 소비 기록의 카테고리별 비율을 막대와 범례로 표시합니다. */
export default function CategoryChart({ categories }: CategoryChartProps) {
  const visibleCategories = categories.filter((category) => category.percentage > 0);
  const chartId = useId();

  return (
    <section>
      <ReportSectionTitle title="카테고리 분포도" />
      <div data-analytics-private="">
        {visibleCategories.length === 0 ? (
          <p
            data-analytics-public=""
            className="mt-3 rounded-lg bg-neutral-50 py-5 text-center text-body-02-medium text-neutral-500"
          >
            카테고리 소비 데이터가 없어요
          </p>
        ) : (
          <>
            <div
              data-analytics-public=""
              data-analytics-private=""
              aria-label="카테고리 분포"
              className="mt-3 flex h-9.75"
              role="group"
            >
              {visibleCategories.map((category, index) => {
                const colorClassName = REPORT_CATEGORY_COLOR_CLASS_NAMES[category.category];

                return (
                  <button
                    data-analytics-public=""
                    data-analytics-private=""
                    aria-label={category.category}
                    aria-describedby={`${chartId}-${index}`}
                    className="group relative h-full focus-visible:outline-none"
                    key={category.category}
                    style={{ width: `${category.percentage}%` }}
                    type="button"
                  >
                    <span
                      aria-hidden
                      className={`absolute inset-0 ${colorClassName} ${index === 0 ? 'rounded-l-lg' : ''} ${index === visibleCategories.length - 1 ? 'rounded-r-lg' : ''} group-focus-visible:ring-2 group-focus-visible:ring-inset group-focus-visible:ring-neutral-900`}
                    />
                    <span id={`${chartId}-${index}`} className="sr-only" data-analytics-public="">
                      {category.category} {category.percentage}%
                    </span>
                    <span>
                      <ReportChartTooltip
                        alignment={
                          index === 0
                            ? 'start'
                            : index === visibleCategories.length - 1
                              ? 'end'
                              : 'center'
                        }
                        markerClassName={colorClassName}
                      >
                        <span data-analytics-public="">{category.category}</span>{' '}
                        <span data-analytics-public="">{category.percentage}%</span>
                      </ReportChartTooltip>
                    </span>
                  </button>
                );
              })}
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-3 gap-y-2 text-body-02-medium text-neutral-600">
              {visibleCategories.map((category) => (
                <li className="flex items-center gap-1.5" key={category.category}>
                  <span
                    aria-hidden
                    className={`size-5 rounded-full ${REPORT_CATEGORY_COLOR_CLASS_NAMES[category.category]}`}
                  />
                  <span data-analytics-public="">{category.category}</span>{' '}
                  <span data-analytics-public="">{category.percentage}%</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
