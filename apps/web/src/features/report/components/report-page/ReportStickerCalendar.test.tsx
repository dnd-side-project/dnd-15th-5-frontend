import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import ReportStickerCalendar from './ReportStickerCalendar';

it('시트를 닫으면 선택했던 날짜로 포커스를 복원한다', () => {
  render(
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
  fireEvent.keyDown(handle, { key: 'Escape' });
  expect(dateButton).toHaveFocus();
});
