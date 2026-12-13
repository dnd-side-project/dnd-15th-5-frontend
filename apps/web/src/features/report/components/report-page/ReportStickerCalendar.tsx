import { Children, createContext, isValidElement, useContext, useRef, useState } from 'react';
import { DayButton, DayPicker, Week } from 'react-day-picker';
import { ko } from 'react-day-picker/locale';

import { useReportCalendarQuery } from '@/features/report/apis/hooks/useReportCalendarQuery';
import { useReportCalendarNavigation } from '@/features/report/hooks/useReportCalendarNavigation';
import type { ReportCalendarRecord } from '@/features/report/types';
import { formatCalendarDate } from '@/features/report/utils/reportCalendar';
import { ChevronRightIcon } from '@/shared/assets/icons';
import { cn } from '@/shared/lib/cn';
import { SegmentedToggle } from '@/shared/ui/segmented-toggle';
import { Skeleton } from '@/shared/ui/skeleton';

import ReportDailyRecordsSheet from './ReportDailyRecordsSheet';
import ReportSectionFeedback from './ReportSectionFeedback';

import type { DayButtonProps, DayProps, WeekProps } from 'react-day-picker';

const CalendarContext = createContext<{
  cursor: Date;
  days: Map<string, ReportCalendarRecord[]>;
  isPending: boolean;
  view: 'week' | 'month';
} | null>(null);

function StickerDayButton({ day, modifiers, children, className, ...props }: DayButtonProps) {
  const context = useContext(CalendarContext)!;
  const records = context.days.get(formatCalendarDate(day.date)) ?? [];
  const image = records.find((record) => record.image)?.image;
  const hasRecords = records.length > 0;
  return (
    <DayButton
      {...props}
      day={day}
      modifiers={modifiers}
      tabIndex={
        context.view === 'week'
          ? day.date.toDateString() === context.cursor.toDateString()
            ? 0
            : -1
          : props.tabIndex
      }
      aria-disabled={context.isPending || props['aria-disabled']}
      aria-label={
        context.isPending ? props['aria-label'] : `${props['aria-label']}, 기록 ${records.length}개`
      }
      className={cn(
        className,
        'relative flex h-20 w-full flex-col items-center overflow-hidden rounded-10 border border-transparent py-1 text-caption-01-medium text-neutral-600 outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
        hasRecords && 'bg-primary-50',
        modifiers.selected && 'border-primary-500 bg-primary-100'
      )}
    >
      <span
        className={cn(
          'flex items-center justify-center rounded-full',
          modifiers.today ? 'size-4.5 bg-primary-500 text-neutral-00' : 'size-5'
        )}
      >
        {children}
      </span>
      {context.isPending ? (
        <Skeleton as="span" className="mt-auto h-12 w-9 max-w-[80%]" />
      ) : (
        image && <img alt="" className="mt-auto h-12 w-9 object-contain" src={image} />
      )}
      {records.length > 1 && (
        <span className="absolute right-0 bottom-0 flex h-4 items-center rounded-tl-10 bg-neutral-600 px-1 py-0.5 text-caption-01-medium text-neutral-00">
          +{records.length - 1}
        </span>
      )}
    </DayButton>
  );
}

function CalendarWeekRow(props: WeekProps) {
  const { cursor, view } = useContext(CalendarContext)!;
  const containsCursor = props.week.days.some(
    ({ date }) => date.toDateString() === cursor.toDateString()
  );
  if (view === 'week' && !containsCursor) {
    // DayPicker가 이동 대상으로 지정한 날짜를 먼저 렌더링해야 버튼이 포커스를 받을 수 있다.
    const containsFocusTarget = Children.toArray(props.children).some(
      (child) => isValidElement<DayProps>(child) && child.props.modifiers?.focused
    );
    if (!containsFocusTarget) return <></>;
  }
  return <Week {...props} />;
}

/** 월·주 단위로 스티커 기록을 확인하는 달력입니다. 서버의 날짜별 소비 기록을 표시합니다. */
export default function ReportStickerCalendar() {
  const { cursor, view, setView, year, month, endMonth, getNavigationDate, updateCursor } =
    useReportCalendarNavigation();
  const { data: days, isPending, isError, refetch } = useReportCalendarQuery(cursor, view);
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [sheetDate, setSheetDate] = useState<Date>();
  const sheetTrigger = useRef<HTMLButtonElement>(null);
  const closeSheet = () => {
    setSheetDate(undefined);
    sheetTrigger.current?.focus();
  };

  return (
    <section aria-label="스티커 기록 달력" className="rounded-16 bg-neutral-00 px-3 py-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={view === 'month' ? '이전 달' : '이전 주'}
            onClick={() => updateCursor(getNavigationDate(-1))}
            className="flex size-8 items-center justify-center rounded-08 text-neutral-600 focus-visible:outline-2 focus-visible:outline-primary-500"
          >
            <ChevronRightIcon aria-hidden className="size-5 rotate-180 [&>path]:stroke-2" />
          </button>
          <h2 aria-live="polite" className="text-body-01-medium text-neutral-700">
            {year}년 {month + 1}월
          </h2>
          <button
            type="button"
            aria-label={view === 'month' ? '다음 달' : '다음 주'}
            onClick={() => updateCursor(getNavigationDate(1))}
            disabled={getNavigationDate(1) > endMonth}
            className="flex size-8 items-center justify-center text-neutral-600 focus-visible:outline-2 focus-visible:outline-primary-500 disabled:cursor-default disabled:text-neutral-300"
          >
            <ChevronRightIcon aria-hidden className="size-5 [&>path]:stroke-2" />
          </button>
        </div>
        <SegmentedToggle
          options={[
            { label: 'W', value: 'week' },
            { label: 'M', value: 'month' },
          ]}
          value={view}
          onValueChange={setView}
          ariaLabel="달력 보기 방식"
          variant="compact"
          className="w-18 shrink-0"
        />
      </div>
      {isPending && (
        <span role="status" className="sr-only">
          달력 기록을 불러오는 중이에요
        </span>
      )}
      <ReportSectionFeedback isError={isError && !days} onRetry={() => void refetch()} />
      <CalendarContext.Provider value={{ cursor, days: days ?? new Map(), isPending, view }}>
        <DayPicker
          mode="single"
          locale={ko}
          weekStartsOn={0}
          month={cursor}
          endMonth={endMonth}
          disabled={{ after: endMonth }}
          onMonthChange={updateCursor}
          selected={selectedDate}
          onSelect={(date) => {
            if (days) setSelectedDate(date);
          }}
          onDayClick={(date, _modifiers, event) => {
            if (!days) return;
            if (event.currentTarget instanceof HTMLButtonElement) {
              sheetTrigger.current = event.currentTarget;
            }
            setSheetDate(date);
          }}
          onDayFocus={updateCursor}
          showOutsideDays={view === 'week'}
          hideNavigation
          components={{ DayButton: StickerDayButton, Week: CalendarWeekRow }}
          className="mt-4"
          classNames={{
            months: 'w-full',
            month: 'w-full',
            month_caption: 'sr-only',
            month_grid: 'w-full table-fixed border-separate border-spacing-1',
            weekday:
              'py-2 text-center text-caption-01-medium text-neutral-500 first:text-red last:text-primary-500',
            day: 'p-0 align-top',
            hidden: 'invisible',
            footer: 'sr-only',
          }}
          footer={
            selectedDate
              ? `${selectedDate.getFullYear()}년 ${selectedDate.getMonth() + 1}월 ${selectedDate.getDate()}일 선택됨`
              : undefined
          }
        />
      </CalendarContext.Provider>
      {sheetDate && days && (
        <ReportDailyRecordsSheet
          date={sheetDate}
          records={days.get(formatCalendarDate(sheetDate)) ?? []}
          onClose={closeSheet}
        />
      )}
    </section>
  );
}
