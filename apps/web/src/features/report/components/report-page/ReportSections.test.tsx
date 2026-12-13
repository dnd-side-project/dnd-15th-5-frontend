import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCategoryDistribution, getSummaryHighlight } from '@/features/report/apis/clients';

import ReportCategoryDistribution from './ReportCategoryDistribution';
import ReportSummaryHighlight from './ReportSummaryHighlight';

jest.mock('@/features/report/apis/clients', () => ({
  getCategoryDistribution: jest.fn(),
  getSummaryHighlight: jest.fn(),
}));
const mockedGetCategoryDistribution = jest.mocked(getCategoryDistribution);
const mockedGetSummaryHighlight = jest.mocked(getSummaryHighlight);

const renderSection = (element: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
};

beforeEach(() => jest.resetAllMocks());

it('방문 기록 요약에 서버가 선정한 카피를 표시한다', async () => {
  mockedGetSummaryHighlight.mockResolvedValue({
    data: {
      type: 'EXPLORATION',
      mainCopy: '새로운 가게를 탐험하고 있어요',
      subCopy: '이번 달 새 가게 8곳에 방문했어요',
    },
  });
  renderSection(<ReportSummaryHighlight />);
  expect(screen.getByRole('status')).toHaveTextContent('방문 기록 요약을 불러오는 중이에요');
  const summaryImage = screen.getByRole('region', { name: '방문 기록 요약' }).querySelector('img');
  expect(summaryImage).toBeInTheDocument();
  expect(await screen.findByText('새로운 가게를 탐험하고 있어요')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: '방문 기록 요약' }).querySelector('img')).toBe(
    summaryImage
  );
  expect(screen.getByText('이번 달 새 가게 8곳에 방문했어요')).toBeInTheDocument();
});

it('요약 조회 실패 시 다시 불러올 수 있다', async () => {
  const user = userEvent.setup();
  mockedGetSummaryHighlight
    .mockRejectedValueOnce(new Error('실패'))
    .mockResolvedValue({ data: { mainCopy: '다시 불러온 요약' } });
  renderSection(<ReportSummaryHighlight />);
  await user.click(await screen.findByRole('button', { name: '다시 불러오기' }));
  expect(await screen.findByText('다시 불러온 요약')).toBeInTheDocument();
});

it('서버의 카테고리 비율과 횟수를 보여주고 나머지 카테고리를 펼친다', async () => {
  const user = userEvent.setup();
  mockedGetCategoryDistribution.mockResolvedValue({
    data: {
      categories: [
        { category: '카페', percentage: 50, count: 10 },
        { category: '음식점', percentage: 20, count: 4 },
        { category: '쇼핑', percentage: 15, count: 3 },
        { category: '운동', percentage: 10, count: 2 },
        { category: '기타', percentage: 5, count: 1 },
      ],
    },
  });
  renderSection(<ReportCategoryDistribution />);
  expect(screen.getByRole('status')).toHaveTextContent('카테고리 분포도를 불러오는 중이에요');
  expect(screen.queryByText('아직 기록이 없어요')).not.toBeInTheDocument();
  expect(await screen.findByText('카페 50%')).toBeInTheDocument();
  expect(screen.getByText('10회')).toBeInTheDocument();
  expect(screen.queryByText('기타 5%')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '카테고리 전체 보기' }));
  expect(screen.getByText('기타 5%')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '카테고리 접기' }));
  expect(screen.queryByText('기타 5%')).not.toBeInTheDocument();
});

it('카테고리가 없으면 빈 상태를 표시한다', async () => {
  mockedGetCategoryDistribution.mockResolvedValue({ data: { categories: [] } });
  renderSection(<ReportCategoryDistribution />);
  expect(await screen.findByText('아직 기록이 없어요')).toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
