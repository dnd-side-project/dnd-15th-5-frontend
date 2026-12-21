import { fireEvent, render, screen } from '@testing-library/react';

import ReportCategoryDistribution from './ReportCategoryDistribution';

it('기본으로 상위 4개 카테고리만 보여주고 펼치면 전체를 보여준다', () => {
  render(<ReportCategoryDistribution />);

  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  const toggle = screen.getByRole('button', { name: '카테고리 전체 보기' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');

  fireEvent.click(toggle);
  expect(screen.getAllByRole('listitem')).toHaveLength(8);
  expect(screen.getByRole('button', { name: '카테고리 접기' })).toHaveAttribute(
    'aria-expanded',
    'true'
  );
});
