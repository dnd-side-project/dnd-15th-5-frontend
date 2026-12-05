import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { useMonthlyReportBanner } from '@/features/report';

import ReportPage from './ReportPage';

jest.mock('@/features/my-page', () => ({
  useGetMyAccount: () => ({ data: { data: { userId: 1 } } }),
}));
jest.mock('@/features/report', () => ({
  ReportHeroSection: jest.requireActual(
    '@/features/report/components/report-page/ReportHeroSection'
  ).default,
  ReportCategoryDistribution: () => <section>카테고리</section>,
  ReportSummaryHighlight: () => <section>요약</section>,
  ReportStickerCalendar: () => <section>달력</section>,
  ReportLinkButton: () => <span>기록 링크</span>,
  createFrequentShopListPath: () => '/report/frequent-shops',
  useMonthlyReportBanner: jest.fn(),
}));
const mockedUseMonthlyReportBanner = jest.mocked(useMonthlyReportBanner);

it('상단 노출 기간에는 큰 배너를 첫 번째에 배치한다', () => {
  mockedUseMonthlyReportBanner.mockReturnValue({
    placement: 'top',
    monthLabel: '9월',
    to: '/report/monthly-report?yearMonth=2026-09',
  });
  render(
    <MemoryRouter>
      <ReportPage />
    </MemoryRouter>
  );
  const banner = screen
    .getByRole('heading', { name: '9월의 기록을 돌아보세요' })
    .closest('section')!;
  expect(banner.parentElement?.firstElementChild).toBe(banner);
  expect(banner.querySelector('.h-45')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /지난달 결산 보기/ })).toHaveAttribute(
    'href',
    '/report/monthly-report?yearMonth=2026-09'
  );
});

it('하단 노출 기간에는 작은 배너를 마지막에 배치한다', () => {
  mockedUseMonthlyReportBanner.mockReturnValue({
    placement: 'bottom',
    monthLabel: '9월',
    to: '/report/monthly-report?yearMonth=2026-09',
  });
  render(
    <MemoryRouter>
      <ReportPage />
    </MemoryRouter>
  );
  const banner = screen.getByText('9월의 기록을 돌아보세요').closest('section')!;
  expect(banner.parentElement?.lastElementChild).toBe(banner);
  expect(banner.querySelector('.h-30')).toBeInTheDocument();
  expect(banner.querySelector('.h-45')).not.toBeInTheDocument();
});

it('생성된 리포트가 없으면 배너를 표시하지 않는다', () => {
  mockedUseMonthlyReportBanner.mockReturnValue(undefined);
  render(
    <MemoryRouter>
      <ReportPage />
    </MemoryRouter>
  );
  expect(screen.queryByText(/기록을/)).not.toBeInTheDocument();
});
