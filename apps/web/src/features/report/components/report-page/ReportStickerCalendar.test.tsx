import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import { getCalendar } from '@/features/report/apis/clients';
import { formatCalendarDate } from '@/features/report/utils/reportCalendar';

import ReportStickerCalendar from './ReportStickerCalendar';

import type { PropsWithChildren } from 'react';

jest.mock('@/features/report/apis/clients', () => ({ getCalendar: jest.fn() }));
jest.mock('@/shared/ui/bottom-sheet', () => ({
  BottomSheet: ({ children }: PropsWithChildren) => <div>{children}</div>,
}));
const mockedGetCalendar = jest.mocked(getCalendar);

it('로딩 중 날짜 칸을 유지하고 조회가 끝나면 날짜별 소비 내역을 열 수 있다', async () => {
  const user = userEvent.setup();
  const today = new Date();
  type CalendarResponse = Awaited<ReturnType<typeof getCalendar>>;
  let resolveCalendar!: (response: CalendarResponse) => void;
  mockedGetCalendar.mockReturnValue(
    new Promise<CalendarResponse>((resolve) => {
      resolveCalendar = resolve;
    })
  );
  const response: CalendarResponse = {
    data: {
      days: [
        {
          date: formatCalendarDate(today),
          records: [
            {
              consumptionId: 1,
              placeName: '새로 연결한 가게',
              category: '카페',
              time: '18:45:00',
              visitOrdinal: 4,
            },
            {
              consumptionId: 2,
              placeName: '새로 연결한 가게',
              category: '카페',
              time: '19:15:00',
              visitOrdinal: 5,
            },
          ],
        },
      ],
    },
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ReportStickerCalendar />
      </MemoryRouter>
    </QueryClientProvider>
  );
  expect(screen.getByText('달력 기록을 불러오는 중이에요')).toHaveClass('sr-only');
  const todayButton = screen
    .getAllByRole('button')
    .find((button) => button.textContent === String(today.getDate()));
  expect(todayButton).toHaveAttribute('aria-disabled', 'true');
  expect(screen.queryByRole('button', { name: /기록 0개/ })).not.toBeInTheDocument();

  resolveCalendar(response);
  await user.click(await screen.findByRole('button', { name: /기록 2개/ }));
  expect(screen.getAllByText('새로 연결한 가게')).toHaveLength(2);
  expect(screen.getByText('4회째 방문')).toBeInTheDocument();
  expect(screen.getByText('5회째 방문')).toBeInTheDocument();
  expect(screen.getByText(/18:45/)).toBeInTheDocument();
  expect(screen.getByText(/19:15/)).toBeInTheDocument();
});
