import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import ReportStickerCalendar from './ReportStickerCalendar';

const renderCalendar = () =>
  render(
    <MemoryRouter>
      <ReportStickerCalendar />
    </MemoryRouter>
  );

afterEach(() => jest.useRealTimers());

it('재렌더링 시 시트 포커스를 유지하고 닫으면 선택했던 날짜로 복원한다', () => {
  const { rerender } = renderCalendar();
  fireEvent.click(screen.getByRole('button', { name: 'W' }));
  const dateButton = screen
    .getAllByRole('button')
    .find((button) => button.getAttribute('aria-label')?.includes('기록'));
  expect(dateButton).toBeDefined();
  dateButton!.focus();
  fireEvent.click(dateButton!);
  const handle = screen.getByRole('button', { name: '바텀시트 높이 조절' });
  handle.focus();
  rerender(
    <MemoryRouter>
      <ReportStickerCalendar />
    </MemoryRouter>
  );
  expect(handle).toHaveFocus();
  fireEvent.keyDown(handle, { key: 'Escape' });
  expect(dateButton).toHaveFocus();
});

it('월 보기에서는 이번 달 이후로 이동할 수 없고 이전 달로는 이동할 수 있다', () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 20));
  renderCalendar();

  expect(screen.getByRole('heading', { name: '2026년 12월' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '다음 달' })).toBeDisabled();

  fireEvent.click(screen.getByRole('button', { name: '이전 달' }));
  expect(screen.getByRole('heading', { name: '2026년 11월' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '다음 달' })).toBeEnabled();
});

it('주 보기에서는 주의 첫 날짜가 속한 달을 표시한다', () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 2));
  renderCalendar();

  fireEvent.click(screen.getByRole('button', { name: 'W' }));
  // 12월 2일이 속한 주는 11월 29일(일)에 시작하므로 11월로 표시한다.
  expect(screen.getByRole('heading', { name: '2026년 11월' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '다음 주' }));
  expect(screen.getByRole('heading', { name: '2026년 12월' })).toBeInTheDocument();
});

it('기록이 없는 날짜를 누르면 빈 상태 시트를 열고 핸들을 누르면 닫는다', () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 20));
  renderCalendar();

  fireEvent.click(screen.getByRole('button', { name: /12월 2일.*기록 0개/ }));
  expect(screen.getByRole('dialog', { name: '2026년 12월 2일 소비 기록' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: '아직 기록이 없어요' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '바텀시트 높이 조절' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('기록이 있는 날짜를 누르면 그날 방문한 가게 목록을 보여준다', () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 20));
  renderCalendar();

  fireEvent.click(screen.getByRole('button', { name: /12월 5일.*기록 2개/ }));
  expect(screen.getByText('한정선 서울역점')).toBeInTheDocument();
  expect(screen.getByText('윤이네김치찌개')).toBeInTheDocument();
});

it('날짜를 변경한 뒤 닫으면 최신 날짜로 포커스를 복원하고 선택을 해제한다', () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 20));
  renderCalendar();
  const firstDate = screen.getByRole('button', { name: /12월 1일.*기록/ });
  firstDate.focus();
  fireEvent.click(firstDate);
  const latestDate = screen.getByRole('button', { name: /12월 5일.*기록/ });
  latestDate.focus();
  fireEvent.click(latestDate);
  expect(screen.getByRole('gridcell', { selected: true })).toContainElement(latestDate);

  const handle = screen.getByRole('button', { name: '바텀시트 높이 조절' });
  handle.focus();
  fireEvent.keyDown(handle, { key: 'Escape' });

  expect(latestDate).toHaveFocus();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('gridcell', { selected: true })).not.toBeInTheDocument();
});

it('주 이동으로 최신 날짜 버튼이 사라지면 이전 주 버튼으로 포커스를 복원한다', () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 20));
  renderCalendar();
  fireEvent.click(screen.getByRole('button', { name: 'W' }));
  const date = screen.getByRole('button', { name: /12월 20일.*기록/ });
  date.focus();
  fireEvent.click(date);
  const previous = screen.getByRole('button', { name: '이전 주' });
  fireEvent.click(previous);
  expect(date).not.toBeInTheDocument();
  const handle = screen.getByRole('button', { name: '바텀시트 높이 조절' });
  handle.focus();
  fireEvent.keyDown(handle, { key: 'Escape' });

  expect(previous).toHaveFocus();
});

it('월 경계를 포함한 주의 이전 달 날짜를 한 번 클릭하면 같은 주에서 시트가 열린다', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 2));
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  renderCalendar();
  await user.click(screen.getByRole('button', { name: 'W' }));

  await user.click(screen.getByRole('button', { name: /11월 30일.*기록/ }));

  expect(screen.getByRole('dialog', { name: '2026년 11월 30일 소비 기록' })).toBeVisible();
  expect(screen.getByRole('button', { name: /12월 2일.*기록/ })).toBeInTheDocument();
});
