import { Link } from 'react-router-dom';

import { ReportCardStackImage } from '@/shared/assets/images/report-page';

type ReportHeroSectionProps =
  | {
      variant: 'previous';
      to: string;
    }
  | {
      variant?: 'current';
      to: string;
      monthLabel: string;
    };

const REPORT_HERO_SECTION_CLASS_NAME = 'relative overflow-hidden rounded-16 bg-report-page-banner';

/** 리포트 페이지 상단에서 월간 기록을 돌아보는 진입 배너를 보여줍니다. 배너 전체가 링크로 동작합니다. */
export default function ReportHeroSection(props: ReportHeroSectionProps) {
  if (props.variant === 'previous') {
    return (
      <section className={REPORT_HERO_SECTION_CLASS_NAME}>
        <Link
          data-analytics-public=""
          className="relative flex h-30 items-center px-5.5 text-neutral-00 outline-none focus-visible:ring-2 focus-visible:ring-neutral-00 focus-visible:ring-inset"
          to={props.to}
        >
          <span className="relative z-report-content flex flex-col items-start gap-1">
            <span data-analytics-public="" className="text-heading-03-semibold">
              지난달 기록을 돌아보세요
            </span>
            <span data-analytics-public="" className="text-body-01-semibold">
              지난달 리포트 보기 <span aria-hidden>→</span>
            </span>
          </span>
          <img
            alt=""
            aria-hidden
            data-analytics-public=""
            className="absolute top-0 right-0 h-38.5 w-auto max-w-none object-contain"
            src={ReportCardStackImage}
          />
        </Link>
      </section>
    );
  }

  return (
    <section className={REPORT_HERO_SECTION_CLASS_NAME}>
      <div className="relative h-45">
        <h2
          data-analytics-public=""
          className="absolute top-10 left-5.5 z-report-content text-heading-02-semibold text-neutral-00"
        >
          {props.monthLabel}의 기록을
          <br />
          돌아보세요
        </h2>
        <Link
          data-analytics-public=""
          className="absolute inset-0 z-report-content flex items-end rounded-16 px-5.5 pb-5 text-body-01-semibold text-neutral-00 outline-none focus-visible:ring-2 focus-visible:ring-neutral-00 focus-visible:ring-inset"
          to={props.to}
        >
          <span className="inline-flex items-center gap-1">
            지난달 결산 보기 <span aria-hidden>→</span>
          </span>
        </Link>
        <img
          alt=""
          aria-hidden
          data-analytics-public=""
          className="absolute top-0 right-0 h-full w-auto max-w-none object-contain"
          src={ReportCardStackImage}
        />
      </div>
    </section>
  );
}
