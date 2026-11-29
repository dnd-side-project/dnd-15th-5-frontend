import type { FrequentShopPeriod } from '@/features/report/types';
import { CheckIcon } from '@/shared/assets/icons';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import { PickerSheet } from '@/shared/ui/picker-sheet';

type PeriodFilterSheetProps = {
  onClose: () => void;
  onSelect: (period: FrequentShopPeriod) => void;
  selectedPeriod: FrequentShopPeriod;
};

const PERIOD_OPTIONS = [
  { label: '이번달', value: 'currentMonth' },
  { label: '전체', value: 'all' },
] as const satisfies readonly { label: string; value: FrequentShopPeriod }[];

const PERIOD_FILTER_SNAP_POINTS = ['hidden', 'medium'] as const;

/** 단골 순위의 집계 기간을 선택하는 바텀시트입니다. */
export default function PeriodFilterSheet({
  onClose,
  onSelect,
  selectedPeriod,
}: PeriodFilterSheetProps) {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.reportPeriodFilter);
  return (
    <PickerSheet
      ariaLabelledBy="period-filter-title"
      contentClassName="px-5 pt-2 pb-9.5"
      fitContent
      initialFocusSelector={'[aria-pressed="true"]'}
      onClose={onClose}
      snapPoint="medium"
      snapPoints={PERIOD_FILTER_SNAP_POINTS}
    >
      <h2
        data-analytics-public=""
        id="period-filter-title"
        className="px-2 pt-1 pb-3 text-title-01-bold text-neutral-900"
      >
        기간
      </h2>
      <ul data-analytics-public="">
        {PERIOD_OPTIONS.map(({ label, value }) => {
          const isSelected = value === selectedPeriod;

          return (
            <li key={value}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(value)}
                className="flex h-13 w-full items-center justify-between rounded-08 px-2 text-body-01-medium text-neutral-600 outline-none focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-1"
              >
                <span>{label}</span>
                {isSelected && (
                  <span className="flex size-8 items-center justify-center text-primary-500">
                    <CheckIcon aria-hidden="true" className="w-4" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </PickerSheet>
  );
}
