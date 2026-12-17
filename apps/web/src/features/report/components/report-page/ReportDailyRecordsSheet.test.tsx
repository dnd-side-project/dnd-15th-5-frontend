import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import ReportDailyRecordsSheet from './ReportDailyRecordsSheet';

const date = new Date(2026, 11, 5);

it('시트 내부에서 포커스를 순환하고 재렌더링 시 현재 포커스를 유지한다', () => {
  const onClose = jest.fn();
  const view = (selectedDate: Date) => (
    <MemoryRouter>
      <button>이전 주</button>
      <ReportDailyRecordsSheet date={selectedDate} records={[]} onClose={onClose} />
    </MemoryRouter>
  );
  const { rerender } = render(view(date));
  const section = screen.getByRole('region', { name: /소비 기록$/ });
  expect(section).toHaveFocus();

  const handle = screen.getByRole('button', { name: '바텀시트 높이 조절' });
  handle.focus();
  rerender(view(new Date(date)));
  expect(handle).toHaveFocus();

  fireEvent.keyDown(handle, { key: 'Tab', shiftKey: true });
  const action = screen.getByRole('link', { name: '소비 기록 작성하기' });
  expect(action).toHaveFocus();
  fireEvent.keyDown(action, { key: 'Tab' });
  expect(handle).toHaveFocus();
});

it('시트 핸들에서 Escape로 닫는다', () => {
  const onClose = jest.fn();
  render(
    <MemoryRouter>
      <ReportDailyRecordsSheet date={date} records={[]} onClose={onClose} />
    </MemoryRouter>
  );
  const handle = screen.getByRole('button', { name: '바텀시트 높이 조절' });
  handle.focus();
  fireEvent.keyDown(handle, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});
