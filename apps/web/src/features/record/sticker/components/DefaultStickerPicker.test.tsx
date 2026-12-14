import { fireEvent, render, screen } from '@testing-library/react';

import { DEFAULT_STICKER_CATEGORIES } from '@/shared/assets/images/ios-stickers/catalog';
import { trackScreen } from '@/shared/lib/analytics';

import DefaultStickerPicker from './DefaultStickerPicker';

jest.mock('@/shared/lib/analytics', () => ({
  ...jest.requireActual('@/shared/lib/analytics'),
  trackScreen: jest.fn(),
}));

it('카테고리·선택값·오류가 바뀌어도 스티커 선택 화면 조회를 추가하지 않는다', () => {
  const props = { onClose: jest.fn(), onConfirm: jest.fn(), isProcessing: false, error: '' };
  const { rerender } = render(<DefaultStickerPicker {...props} />);
  expect(trackScreen).toHaveBeenCalledWith('REC_Choose Sticker');
  jest.mocked(trackScreen).mockClear();
  for (const category of DEFAULT_STICKER_CATEGORIES) {
    fireEvent.click(screen.getByRole('button', { name: category }));
  }
  rerender(<DefaultStickerPicker {...props} error="선택에 실패했어요" />);
  expect(jest.mocked(trackScreen).mock.calls).toEqual([]);
});
