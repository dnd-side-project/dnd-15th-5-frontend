import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import ReportStickerCalendar from './ReportStickerCalendar';

it('재렌더링 시 시트 포커스를 유지하고 닫으면 선택했던 날짜로 복원한다', () => {
  const { rerender } = render(
    <MemoryRouter>
      <ReportStickerCalendar />
    </MemoryRouter>
  );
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
