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

it('날짜를 누르면 해당 날짜의 실제 소비 내역을 표시한다', async () => {
  const user = userEvent.setup();
  const today = formatCalendarDate(new Date());
  mockedGetCalendar.mockResolvedValue({
    data: {
      days: [
        {
          date: today,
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
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ReportStickerCalendar />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await user.click(await screen.findByRole('button', { name: /기록 2개/ }));
  expect(screen.getAllByText('새로 연결한 가게')).toHaveLength(2);
  expect(screen.getByText('4회째 방문')).toBeInTheDocument();
  expect(screen.getByText('5회째 방문')).toBeInTheDocument();
  expect(screen.getByText(/18:45/)).toBeInTheDocument();
  expect(screen.getByText(/19:15/)).toBeInTheDocument();
});
