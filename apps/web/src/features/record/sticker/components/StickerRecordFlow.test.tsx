import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import {
  disposeStickerBackground,
  prepareStickerBackground,
  removeStickerBackground,
} from '@/features/record/sticker/background-removal/removeStickerBackground';
import {
  composeSticker,
  cropStickerImage,
  FULL_STICKER_CROP,
  prepareStickerImage,
} from '@/features/record/sticker/image/stickerImage';
import { TEST_CONSUMPTION_DETAIL } from '@/features/record/testFixtures';
import { createEditConsumptionInitialValue } from '@/features/record/utils/createEditConsumptionInitialValue';
import { isNativeApp, requestToNative } from '@/shared/lib/bridge';

import StickerRecordFlow from './StickerRecordFlow';

import type { BridgeResult } from '@chapchap/shared/bridge';

const mockShowToast = jest.fn();

jest.mock('@/shared/lib/bridge', () => ({ isNativeApp: jest.fn(), requestToNative: jest.fn() }));
jest.mock('@/shared/ui/toast', () => ({ useToast: () => ({ showToast: mockShowToast }) }));
jest.mock('@/shared/assets/images/ios-stickers/img-coffee.png', () => 'coffee.png');
jest.mock('@/shared/assets/images/ios-stickers/img-cake.png', () => 'cake.png');

jest.mock('@/features/record/sticker/background-removal/removeStickerBackground', () => ({
  removeStickerBackground: jest.fn(),
  prepareStickerBackground: jest.fn(),
  disposeStickerBackground: jest.fn(),
}));
jest.mock('@/features/record/sticker/image/stickerImage', () => ({
  ...jest.requireActual('@/features/record/sticker/image/stickerImage'),
  prepareStickerImage: jest.fn(),
  composeSticker: jest.fn(),
  cropStickerImage: jest.fn(),
}));

const mockRemove = jest.mocked(removeStickerBackground);
const mockClose = jest.fn();
const originalFetch = globalThis.fetch;
const defaultStickerImage = new Blob(['emoji'], { type: 'image/png' });
const photo = new File(['photo'], 'photo.png', { type: 'image/png' });

it.each([false, true])(
  '앱 여부(%s)에 따른 상단 배치를 방법 선택·기본 스티커·자르기에 일괄 적용한다',
  (isApp) => {
    jest.mocked(isNativeApp).mockReturnValue(isApp);
    render(<StickerRecordFlow onClose={mockClose} />);
    const closeButton = () => screen.getByRole('button', { name: '기록 닫고 홈으로 이동' });
    const initialHeader = closeButton().closest('header')!.parentElement!;
    expect(initialHeader).toHaveClass(
      isApp
        ? 'top-[calc(1rem+env(safe-area-inset-top))]'
        : 'top-[max(4.8125rem,calc(env(safe-area-inset-top)+1.8125rem))]'
    );
    expect(initialHeader.parentElement).toHaveClass(
      isApp
        ? 'h-[calc(3.5rem+env(safe-area-inset-top))]'
        : 'h-[max(7rem,calc(env(safe-area-inset-top)+4rem))]'
    );
    fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
    const defaultHeader = closeButton().closest('header')!.parentElement!.parentElement!;
    expect(defaultHeader).toHaveClass(isApp ? 'h-[calc(3.5rem+env(safe-area-inset-top))]' : 'h-32');
    fireEvent.change(screen.getByLabelText('사진 가져오기'), { target: { files: [photo] } });
    const cropHeader = closeButton().closest('header')!;
    expect(cropHeader).toHaveClass(
      isApp
        ? 'top-[calc(1rem+env(safe-area-inset-top))]'
        : 'top-[max(4.8125rem,calc(env(safe-area-inset-top)+1.8125rem))]'
    );
    expect(cropHeader.parentElement).toHaveClass(
      isApp
        ? 'h-[calc(3.5rem+env(safe-area-inset-top))]'
        : 'h-[max(8.375rem,calc(env(safe-area-inset-top)+5.375rem))]'
    );
    expect(screen.getByAltText('자를 사진').closest('.min-h-80')).toHaveClass(
      isApp ? 'pt-6' : 'pt-16'
    );
  }
);
const croppedPhoto = new File(['cropped'], 'sticker-crop.png', { type: 'image/png' });
const selectPhoto = () =>
  fireEvent.change(screen.getByLabelText('사진 가져오기'), { target: { files: [photo] } });
// NOTE: jsdom은 이미지를 디코딩하지 않아 자르기 화면이 읽는 원본 크기를 직접 지정한다.
const loadCropImage = () => {
  const image = screen.getByAltText('자를 사진');
  Object.defineProperty(image, 'naturalWidth', { value: 300 });
  Object.defineProperty(image, 'naturalHeight', { value: 400 });
  fireEvent.load(image);
};
const upload = () => {
  selectPhoto();
  loadCropImage();
  fireEvent.click(screen.getByRole('button', { name: '스티커로 만들기' }));
};
const loadCameraSticker = async () =>
  fireEvent.load(await screen.findByAltText('흰색 테두리가 적용된 스티커'));
const finishGalleryGeneration = async () => {
  fireEvent.load(await screen.findByAltText('흰색 테두리가 적용된 스티커'));
  await screen.findByAltText('기록에 적용한 스티커');
};
const expectGalleryFailureToast = () =>
  expect(mockShowToast).toHaveBeenCalledWith({
    type: 'error',
    message: '스티커를 만들지 못했어요. 다시 시도해주세요.',
  });
const expectAllUrlsReleased = () => {
  const createdUrls = jest.mocked(URL.createObjectURL).mock.results.map(({ value }) => value);
  const releasedUrls = jest.mocked(URL.revokeObjectURL).mock.calls.map(([url]) => url);
  expect(releasedUrls).toEqual(expect.arrayContaining(createdUrls));
};

it.each([false, true])(
  '웹·앱(%s)에서 사진을 고르기 전 갤러리 진입부터 모델을 준비한다',
  (isApp) => {
    jest.mocked(isNativeApp).mockReturnValue(isApp);
    if (isApp) {
      jest.mocked(requestToNative).mockReturnValueOnce(new Promise(() => {}));
    }
    const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
    expect(prepareStickerBackground).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '이미지 가져오기' }));
    expect(prepareStickerBackground).toHaveBeenCalledTimes(1);
    expect(mockRemove).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: '사진 자르기' })).not.toBeInTheDocument();
    unmount();
    expect(disposeStickerBackground).toHaveBeenCalledTimes(1);
  }
);

it('앱에서 가져온 갤러리 이미지는 파일 선택 메뉴 없이 자르기 화면으로 연결한다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest
    .mocked(requestToNative)
    .mockResolvedValue({ status: 'success', base64: btoa('gallery'), mimeType: 'image/jpeg' });
  render(<StickerRecordFlow onClose={mockClose} />);
  const filePicker = jest.spyOn(screen.getByLabelText('사진 가져오기'), 'click');
  fireEvent.click(screen.getByRole('button', { name: '이미지 가져오기' }));
  expect(await screen.findByRole('heading', { name: '사진 자르기' })).toBeVisible();
  expect(requestToNative).toHaveBeenCalledWith('pickStickerImage', {});
  expect(filePicker).not.toHaveBeenCalled();
});

it('이미지 변경을 그만두면 기존 스티커와 입력 내용으로 돌아간다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  const sticker = await openRecordedDefault();
  const source = sticker.getAttribute('src');
  fireEvent.change(screen.getByRole('textbox', { name: '금액' }), { target: { value: '5500' } });
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '케이크 스티커' }));
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경 종료' }));
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }));
  expect(screen.getByAltText('기록에 적용한 스티커')).toHaveAttribute('src', source);
  expect(screen.getByRole('textbox', { name: '금액' })).toHaveValue('5,500');
  expect(mockClose).not.toHaveBeenCalled();
});

it.each(['그만두기', '계속하기'])(
  '이미지 변경 확인 중 처리가 끝나도 %s 선택 전에는 적용하지 않는다',
  async (action) => {
    render(<StickerRecordFlow onClose={mockClose} />);
    const sticker = await openRecordedDefault();
    const originalSource = sticker.getAttribute('src');
    const download = screen.getByRole('link', { name: '스티커 PNG 다운로드' });
    const originalUrl = download.getAttribute('href');
    fireEvent.change(screen.getByRole('textbox', { name: '금액' }), { target: { value: '5500' } });
    let finish!: (response: Response) => void;
    jest.mocked(fetch).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );
    fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
    fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
    fireEvent.click(screen.getByRole('button', { name: '케이크 스티커' }));
    fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
    fireEvent.click(screen.getByRole('button', { name: '이미지 변경 종료' }));
    await act(async () => finish({ ok: true, blob: async () => defaultStickerImage } as Response));
    expect(sticker).toHaveAttribute('src', originalSource);
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(originalUrl);
    expect(screen.getByRole('dialog', { name: '이미지 변경을 그만둘까요?' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: action }));
    const result = screen.getByAltText('기록에 적용한 스티커');
    if (action === '그만두기') {
      expect(result).toHaveAttribute('src', originalSource);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo-1');
      expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(originalUrl);
    } else {
      expect(result).toHaveAttribute('src', 'cake.png');
      expect(download).toHaveAttribute('href', 'blob:photo-1');
      expect(URL.revokeObjectURL).toHaveBeenCalledWith(originalUrl);
    }
    expect(screen.getByRole('textbox', { name: '금액' })).toHaveValue('5,500');
    expect(mockClose).not.toHaveBeenCalled();
  }
);

it('이미지 변경을 그만둔 뒤 도착한 결과는 무시하고 다음 변경은 정상 적용한다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  await openRecordedDefault();
  const download = screen.getByRole('link', { name: '스티커 PNG 다운로드' });
  const originalUrl = download.getAttribute('href');
  let finish!: (response: Response) => void;
  jest.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '케이크 스티커' }));
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경 종료' }));
  fireEvent.click(screen.getByRole('button', { name: '그만두기' }));
  await act(async () => finish({ ok: true, blob: async () => defaultStickerImage } as Response));
  expect(download).toHaveAttribute('href', originalUrl);
  expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '케이크 스티커' }));
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  await waitFor(() => expect(download).not.toHaveAttribute('href', originalUrl));
});

it.each([
  ['단계 이동', '성공'],
  ['단계 이동', '실패'],
  ['변경 종료', '성공'],
  ['변경 종료', '실패'],
])('갤러리 요청 후 %s하면 늦은 %s 응답을 무시한다', async (transition, outcome) => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  let finish!: (result: BridgeResult<'pickStickerImage'>) => void;
  let fail!: (error: Error) => void;
  jest.mocked(requestToNative).mockImplementationOnce(
    () =>
      new Promise((resolve, reject) => {
        finish = resolve;
        fail = reject;
      })
  );
  const initialValue = createEditConsumptionInitialValue(TEST_CONSUMPTION_DETAIL)!;
  render(
    <StickerRecordFlow
      initialValue={initialValue}
      selectedShop={initialValue.draft.shop}
      onClose={mockClose}
    />
  );
  const originalSticker = screen.getByAltText('기록에 적용한 스티커');
  fireEvent.change(screen.getByRole('textbox', { name: '금액' }), { target: { value: '8800' } });
  fireEvent.click(screen.getByRole('button', { name: '사진 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '이미지 가져오기' }));
  await waitFor(() => expect(requestToNative).toHaveBeenCalledWith('pickStickerImage', {}));
  fireEvent.click(screen.getByRole('button', { name: '사진 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  await screen.findByRole('heading', { name: '스티커를 골라주세요' });
  if (transition === '변경 종료') {
    fireEvent.click(screen.getByRole('button', { name: '이미지 변경 종료' }));
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }));
  }
  await act(async () => {
    if (outcome === '성공')
      finish({ status: 'success', base64: btoa('gallery'), mimeType: 'image/jpeg' });
    else fail(new Error('late gallery failure'));
  });
  expect(screen.queryByRole('heading', { name: '사진 자르기' })).not.toBeInTheDocument();
  expect(originalSticker).toHaveAttribute('src', initialValue.sticker);
  expect(mockShowToast).not.toHaveBeenCalled();
  if (transition === '변경 종료') {
    expect(originalSticker).toBeVisible();
    expect(screen.getByRole('textbox', { name: '금액' })).toHaveValue('8,800');
  } else {
    expect(screen.getByRole('heading', { name: '스티커를 골라주세요' })).toBeVisible();
  }
});

it('앱 갤러리를 취소하면 기존 스티커와 폼 입력을 유지한다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest.mocked(requestToNative).mockResolvedValue({ status: 'cancelled' });
  const initialValue = createEditConsumptionInitialValue(TEST_CONSUMPTION_DETAIL)!;
  render(
    <StickerRecordFlow
      initialValue={initialValue}
      selectedShop={initialValue.draft.shop}
      onClose={mockClose}
    />
  );
  const sticker = screen.getByAltText('기록에 적용한 스티커');
  fireEvent.change(screen.getByRole('textbox', { name: '금액' }), { target: { value: '5500' } });
  fireEvent.click(screen.getByRole('button', { name: /이미지 변경|사진 변경/ }));
  fireEvent.click(screen.getByRole('button', { name: '이미지 가져오기' }));
  await waitFor(() => expect(requestToNative).toHaveBeenCalledWith('pickStickerImage', {}));
  expect(screen.getByAltText('기록에 적용한 스티커')).toBe(sticker);
  expect(screen.getByRole('textbox', { name: '금액' })).toHaveValue('5,500');
  expect(screen.queryByRole('heading', { name: '사진 자르기' })).not.toBeInTheDocument();
});

beforeEach(() => {
  jest.clearAllMocks();
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    blob: async () => defaultStickerImage,
  });
  jest.mocked(isNativeApp).mockReturnValue(false);
  let nextUrl = 0;
  URL.createObjectURL = jest.fn(() => 'blob:photo-' + nextUrl++);
  URL.revokeObjectURL = jest.fn();
  jest.mocked(prepareStickerImage).mockResolvedValue(new Blob());
  jest.mocked(composeSticker).mockResolvedValue(new Blob());
  jest.mocked(cropStickerImage).mockResolvedValue(croppedPhoto);
  mockRemove.mockResolvedValue(new Blob());
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

it.each([false, true])(
  '기존 기본 스티커로 돌아오면 서버 ID를 복원하고 미디어 변경을 해제한다: %s',
  async (changeFirst) => {
    const initialValue = createEditConsumptionInitialValue({
      ...TEST_CONSUMPTION_DETAIL,
      imageId: null,
      imageUrl: null,
      stickerItemId: 5,
      stickerName: '케이크',
    })!;
    const onDirtyChange = jest.fn();
    const onSubmit = jest.fn();
    render(
      <StickerRecordFlow
        initialValue={initialValue}
        selectedShop={initialValue.draft.shop}
        onDirtyChange={onDirtyChange}
        onSubmit={onSubmit}
        onClose={mockClose}
      />
    );
    const selectSticker = async (name: string) => {
      fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
      fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
      fireEvent.click(await screen.findByRole('button', { name: `${name} 스티커` }));
      fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
      await screen.findByRole('button', { name: '수정완료' });
    };
    if (changeFirst) {
      await selectSticker('커피');
      expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    }
    await selectSticker('케이크');
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('button', { name: '수정완료' })).toBeDisabled();
    expect(screen.getByAltText('기록에 적용한 스티커')).toHaveAttribute(
      'src',
      initialValue.sticker
    );
    fireEvent.change(screen.getByRole('textbox', { name: '메모' }), {
      target: { value: '메모만 수정' },
    });
    fireEvent.click(screen.getByRole('button', { name: '수정완료' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'saved', stickerItemId: 5 }),
      expect.anything()
    );
  }
);

it('수정 중 사진 자르기의 X는 이미지 변경 종료를 확인하고 계속할 수 있다', async () => {
  const onDirtyChange = jest.fn();
  const initialValue = createEditConsumptionInitialValue(TEST_CONSUMPTION_DETAIL)!;
  render(
    <StickerRecordFlow
      initialValue={initialValue}
      selectedShop={initialValue.draft.shop}
      onDirtyChange={onDirtyChange}
      onClose={mockClose}
    />
  );
  selectPhoto();
  expect(onDirtyChange).toHaveBeenLastCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경 종료' }));
  expect(screen.getByRole('dialog', { name: '이미지 변경을 그만둘까요?' })).toBeVisible();
  expect(mockClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '계속하기' }));
  loadCropImage();
  fireEvent.click(screen.getByRole('button', { name: '스티커로 만들기' }));
  await screen.findByAltText('흰색 테두리가 적용된 스티커');
  expect(screen.queryByRole('button', { name: '기록 닫고 홈으로 이동' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '뒤로 가기' })).not.toBeInTheDocument();
});

it.each(['케이크', '피자'])(
  '저장된 기본 스티커 선택을 복원하고 카테고리가 다른 항목은 자동 선택하지 않는다: %s',
  async (stickerName) => {
    const initialValue = createEditConsumptionInitialValue({
      ...TEST_CONSUMPTION_DETAIL,
      imageId: null,
      imageUrl: null,
      stickerItemId: 5,
      stickerName,
    })!;
    render(
      <StickerRecordFlow
        initialValue={initialValue}
        selectedShop={initialValue.draft.shop}
        onClose={mockClose}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
    fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
    expect(await screen.findByRole('button', { name: '커피 스티커' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    if (stickerName === '케이크') {
      expect(screen.getByRole('button', { name: '케이크 스티커' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(screen.getByRole('button', { name: '이 스티커로 기록하기' })).toBeEnabled();
    } else {
      expect(screen.getByRole('button', { name: '이 스티커로 기록하기' })).toBeDisabled();
    }
  }
);

it('사진 선택부터 기록 미리보기와 PNG 다운로드까지 이어진다', async () => {
  const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
  upload();
  await finishGalleryGeneration();
  expect(screen.getByAltText('기록에 적용한 스티커')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: '메모' }), {
    target: { value: '다시 잘라도 유지할 메모' },
  });
  expect(screen.getByRole('link', { name: '스티커 PNG 다운로드' })).toHaveAttribute(
    'download',
    'chapchap-sticker.png'
  );
  fireEvent.click(screen.getByRole('button', { name: '사진 변경' }));
  expect(screen.getByRole('dialog', { name: '이미지 변경' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '변경 취소' }));
  expect(screen.getByAltText('기록에 적용한 스티커')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }));
  expect(screen.getByRole('heading', { name: '사진 자르기' })).toBeVisible();
  expect(screen.getByAltText('자를 사진')).toHaveAttribute('src', 'blob:photo-0');
  expect(URL.revokeObjectURL).not.toHaveBeenCalledWith('blob:photo-0');
  loadCropImage();
  fireEvent.click(screen.getByRole('button', { name: '스티커로 만들기' }));
  await finishGalleryGeneration();
  expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('다시 잘라도 유지할 메모');
  unmount();
  expectAllUrlsReleased();
});

it('가져온 사진은 자르기를 완료한 뒤 자른 사진으로 스티커를 만든다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  selectPhoto();
  expect(screen.getByRole('heading', { name: '사진 자르기' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '스티커로 만들기' })).toBeDisabled();
  loadCropImage();
  expect(mockRemove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '스티커로 만들기' }));
  await screen.findByAltText('흰색 테두리가 적용된 스티커');
  expect(cropStickerImage).toHaveBeenCalledWith(photo, FULL_STICKER_CROP);
  expect(prepareStickerImage).toHaveBeenCalledWith(croppedPhoto);
});

it('자르기에는 뒤로가기 없이 X만 표시하고 종료 확인 후 나간다', () => {
  const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
  selectPhoto();
  expect(screen.queryByRole('button', { name: '뒤로 가기' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '기록 닫고 홈으로 이동' }));
  fireEvent.click(screen.getByRole('button', { name: '나가기' }));
  expect(mockClose).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('dialog', { name: '기록 작성을 그만둘까요?' })).toBeVisible();
  expect(screen.getByAltText('자를 사진')).toBeInTheDocument();
  expect(screen.queryByText('오늘의 방문을 사진으로 남겨요')).not.toBeInTheDocument();
  expect(cropStickerImage).not.toHaveBeenCalled();
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  unmount();
  expectAllUrlsReleased();
});

it('가져온 사진의 생성이 실패하면 같은 자르기 영역으로 돌아가 오류 토스트를 띄운다', async () => {
  mockRemove.mockRejectedValueOnce(new Error('처리 실패'));
  render(<StickerRecordFlow onClose={mockClose} />);
  upload();
  expect(await screen.findByRole('heading', { name: '사진 자르기' })).toBeVisible();
  expect(screen.getByAltText('자를 사진')).toHaveAttribute('src', 'blob:photo-0');
  expectGalleryFailureToast();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  loadCropImage();
  fireEvent.click(screen.getByRole('button', { name: '스티커로 만들기' }));
  await finishGalleryGeneration();
  expect(mockRemove).toHaveBeenCalledTimes(2);
  expect(cropStickerImage).toHaveBeenLastCalledWith(photo, FULL_STICKER_CROP);
});

it('자르는 중 종료 확인을 열면 생성이 끝나도 계속 작성하기 전까지 기록 화면을 열지 않는다', async () => {
  let finishCrop!: (file: File) => void;
  jest.mocked(cropStickerImage).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishCrop = resolve;
      })
  );
  render(<StickerRecordFlow onClose={mockClose} />);
  upload();
  fireEvent.click(screen.getByRole('button', { name: '기록 닫고 홈으로 이동' }));
  expect(screen.getByRole('dialog', { name: '기록 작성을 그만둘까요?' })).toBeVisible();
  await act(async () => finishCrop(croppedPhoto));
  fireEvent.load(await screen.findByAltText('흰색 테두리가 적용된 스티커'));
  expect(screen.queryByAltText('기록에 적용한 스티커')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '계속 작성하기' }));
  expect(await screen.findByAltText('기록에 적용한 스티커')).toBeInTheDocument();
  expect(mockClose).not.toHaveBeenCalled();
});

it('생성한 스티커 이미지를 표시하지 못해도 자르기 화면으로 돌아가 오류 토스트를 띄운다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  upload();
  fireEvent.error(await screen.findByAltText('흰색 테두리가 적용된 스티커'));
  expect(screen.getByRole('heading', { name: '사진 자르기' })).toBeVisible();
  expectGalleryFailureToast();
  expect(screen.queryByAltText('기록에 적용한 스티커')).not.toBeInTheDocument();
});

it('생성 중 화면을 나가면 늦은 결과를 무시하고 추론 중단 신호를 보낸다', async () => {
  let finish!: (blob: Blob) => void;
  mockRemove.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
  upload();
  await waitFor(() => expect(mockRemove).toHaveBeenCalledTimes(1));
  const signal = mockRemove.mock.calls[0][1];
  expect(screen.queryByRole('button', { name: '뒤로 가기' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '기록 닫고 홈으로 이동' })).not.toBeInTheDocument();
  unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => finish(new Blob()));
  expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
});

it('화면을 나가면 이미지 URL을 해제한다', async () => {
  const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
  upload();
  await screen.findByAltText('흰색 테두리가 적용된 스티커');
  unmount();
  expectAllUrlsReleased();
});

it('일반 웹에서는 이미지 가져오기만 제공한다', () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  expect(screen.queryByRole('button', { name: '촬영하기' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '이미지 가져오기' })).toBeEnabled();
});

it.each([false, true])(
  '앱 여부가 %s여도 가져온 사진은 사진 다시 고르기로 갤러리를 연다',
  async (isApp) => {
    jest.mocked(isNativeApp).mockReturnValue(isApp);
    jest.mocked(requestToNative).mockResolvedValue({ status: 'cancelled' });
    render(<StickerRecordFlow onClose={mockClose} />);
    const input = screen.getByLabelText('사진 가져오기');
    const click = jest.spyOn(input, 'click');
    selectPhoto();
    loadCropImage();
    expect(screen.getByRole('button', { name: '스티커로 만들기' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: '다시 찍기' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '사진 다시 고르기' }));
    expect(click).toHaveBeenCalledTimes(isApp ? 0 : 1);
    if (isApp) expect(requestToNative).toHaveBeenCalledWith('pickStickerImage', {});
    else expect(requestToNative).not.toHaveBeenCalled();
  }
);

it('촬영한 사진은 자르기 없이 스티커 생성으로 넘어가고 다시 찍기는 작성 중 기록으로 카메라를 연다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest
    .mocked(requestToNative)
    .mockResolvedValueOnce({ status: 'success', base64: btoa('photo'), mimeType: 'image/jpeg' })
    .mockResolvedValueOnce({ status: 'cancelled' });
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
  await loadCameraSticker();
  expect(cropStickerImage).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: '뒤로 가기' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '기록 닫고 홈으로 이동' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '이 스티커 사용' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: '사진 다시 고르기' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '다시 찍기' }));
  await waitFor(() => expect(screen.getByRole('button', { name: '다시 찍기' })).toBeEnabled());
  expect(requestToNative).toHaveBeenCalledTimes(2);
  expect(requestToNative).toHaveBeenLastCalledWith('captureStickerPhoto', {
    hasActiveRecord: true,
  });
});

it('촬영한 사진의 배경 제거를 다시 시도해도 다시 찍기 동작을 유지한다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest
    .mocked(requestToNative)
    .mockResolvedValue({ status: 'success', base64: btoa('photo'), mimeType: 'image/jpeg' });
  mockRemove.mockRejectedValueOnce(new Error('처리 실패'));
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  await screen.findByAltText('흰색 테두리가 적용된 스티커');
  expect(screen.getByRole('button', { name: '다시 찍기' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: '사진 다시 고르기' })).not.toBeInTheDocument();
});

it('앱 카메라 사진을 브릿지로 받아 배경 제거 후 기록 화면에 적용한다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest
    .mocked(requestToNative)
    .mockResolvedValue({ status: 'success', base64: btoa('photo'), mimeType: 'image/jpeg' });
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
  await loadCameraSticker();
  expect(requestToNative).toHaveBeenCalledWith('captureStickerPhoto', { hasActiveRecord: false });
  expect(prepareStickerImage).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'sticker-photo.jpg', type: 'image/jpeg' })
  );
  fireEvent.click(screen.getByRole('button', { name: '이 스티커 사용' }));
  expect(screen.getByAltText('기록에 적용한 스티커')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '가게 정보 검색' })).toBeInTheDocument();
});

it('앱 촬영 취소는 오류 없이 선택 화면을 유지한다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest.mocked(requestToNative).mockResolvedValue({ status: 'cancelled' });
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
  await waitFor(() => expect(screen.getByRole('button', { name: '촬영하기' })).toBeEnabled());
  expect(mockRemove).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('카메라 권한 거부 시 설정 안내를 표시한다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest.mocked(requestToNative).mockResolvedValue({ status: 'permissionDenied' });
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('카메라 권한');
  expect(mockRemove).not.toHaveBeenCalled();
});

it.each([false, true])(
  '카메라에서 기록 종료를 반환하면 작성 중인 기록 유무 %s와 무관하게 홈 종료를 요청한다',
  async (hasRecord) => {
    jest.mocked(isNativeApp).mockReturnValue(true);
    jest.mocked(requestToNative).mockResolvedValue({ status: 'closed' });
    render(<StickerRecordFlow onClose={mockClose} />);
    if (hasRecord) {
      await openRecordedDefault();
      fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
      fireEvent.click(screen.getByRole('button', { name: '사진찍기' }));
    } else {
      fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
    }
    await waitFor(() => expect(requestToNative).toHaveBeenCalled());
    if (hasRecord) expect(await screen.findByAltText('기록에 적용한 스티커')).toBeVisible();
    else await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1));
    expect(mockClose).toHaveBeenCalledTimes(hasRecord ? 0 : 1);
    expect(requestToNative).toHaveBeenCalledWith('captureStickerPhoto', {
      hasActiveRecord: hasRecord,
      ...(hasRecord ? { isChangingImage: true } : {}),
    });
    expect(
      screen.queryByRole('dialog', { name: '기록 작성을 그만둘까요?' })
    ).not.toBeInTheDocument();
  }
);

it('빈 방식 선택 화면의 닫기는 바로 기록을 종료한다', () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '기록 닫고 홈으로 이동' }));
  expect(mockClose).toHaveBeenCalled();
});

it.each(['crop', 'camera', 'default', 'form', 'resumed-source'])(
  '%s 단계의 X는 종료 확인을 거치고 계속 작성 시 화면을 유지한다',
  async (stage) => {
    if (stage === 'camera') {
      jest.mocked(isNativeApp).mockReturnValue(true);
      jest
        .mocked(requestToNative)
        .mockResolvedValue({ status: 'success', base64: btoa('photo'), mimeType: 'image/jpeg' });
    }
    const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
    if (stage === 'crop') selectPhoto();
    else if (stage === 'gallery') {
      upload();
      await screen.findByAltText('흰색 테두리가 적용된 스티커');
    } else if (stage === 'camera') {
      fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
      await screen.findByAltText('흰색 테두리가 적용된 스티커');
    } else if (stage === 'default')
      fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
    else {
      await openRecordedDefault();
      if (stage === 'resumed-source')
        fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }));
    }

    const changingImage = stage === 'resumed-source';
    const title = changingImage ? '이미지 변경을 그만둘까요?' : '기록 작성을 그만둘까요?';
    const exitButton = screen.getByRole('button', {
      name: changingImage ? '이미지 변경 종료' : '기록 닫고 홈으로 이동',
    });
    fireEvent.click(exitButton);
    expect(screen.getByRole('dialog', { name: title })).toBeVisible();
    expect(mockClose).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: changingImage ? '계속하기' : '계속 작성하기' })
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(exitButton).toBeVisible();
    fireEvent.click(exitButton);
    fireEvent.click(screen.getByRole('button', { name: changingImage ? '그만두기' : '나가기' }));
    expect(mockClose).toHaveBeenCalledTimes(changingImage ? 0 : 1);
    if (changingImage) expect(screen.getByAltText('기록에 적용한 스티커')).toBeVisible();
    else expect(screen.getByRole('dialog', { name: title })).toBeVisible();
    unmount();
    expectAllUrlsReleased();
  }
);

it('촬영한 사진 폼에서 뒤로 가면 기존 촬영 결과로 돌아가고 입력을 유지한다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest
    .mocked(requestToNative)
    .mockResolvedValue({ status: 'success', base64: btoa('photo'), mimeType: 'image/jpeg' });
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
  await loadCameraSticker();
  fireEvent.click(screen.getByRole('button', { name: '이 스티커 사용' }));
  const sticker = screen.getByAltText('기록에 적용한 스티커');
  fireEvent.change(screen.getByRole('textbox', { name: '메모' }), {
    target: { value: '촬영 기록 초안' },
  });
  fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }));
  expect(screen.getByRole('button', { name: '다시 찍기' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: '사진 자르기' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: '작성 중인 기록으로 돌아가기' })
  ).not.toBeInTheDocument();
  await loadCameraSticker();
  fireEvent.click(screen.getByRole('button', { name: '이 스티커 사용' }));
  expect(screen.getByAltText('기록에 적용한 스티커')).toBe(sticker);
  expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('촬영 기록 초안');
  expect(requestToNative).toHaveBeenCalledTimes(1);
});

it('카메라 대기 중 화면을 나가면 늦게 도착한 사진을 처리하지 않는다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  let finish: (value: {
    status: 'success';
    base64: string;
    mimeType: 'image/jpeg';
  }) => void = () => {};
  jest.mocked(requestToNative).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '촬영하기' }));
  unmount();
  await act(async () =>
    finish({ status: 'success', base64: btoa('photo'), mimeType: 'image/jpeg' })
  );
  expect(mockRemove).not.toHaveBeenCalled();
});

it('테두리가 포함된 기본 스티커 PNG 원본을 기록과 다운로드에 적용한다', async () => {
  const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  expect(screen.getByRole('heading', { name: '스티커를 골라주세요' })).toBeInTheDocument();
  expect(screen.queryByAltText('기록에 적용한 스티커')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '커피 스티커' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  fireEvent.click(screen.getByRole('button', { name: '케이크 스티커' }));
  expect(screen.getByRole('button', { name: '커피 스티커' })).toHaveAttribute(
    'aria-pressed',
    'false'
  );
  expect(screen.getByRole('button', { name: '케이크 스티커' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  expect(screen.getByRole('button', { name: '이 스티커로 기록하기' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  const sticker = await screen.findByAltText('기록에 적용한 스티커');
  expect(fetch).toHaveBeenCalledWith('cake.png', { signal: expect.any(AbortSignal) });
  expect(composeSticker).not.toHaveBeenCalled();
  expect(URL.createObjectURL).toHaveBeenCalledWith(defaultStickerImage);
  expect(prepareStickerBackground).not.toHaveBeenCalled();
  expect(sticker).toHaveAttribute('src', 'cake.png');
  expect(screen.getByRole('link', { name: '스티커 PNG 다운로드' })).toHaveAttribute(
    'href',
    'blob:photo-0'
  );
  expect(mockRemove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '변경 취소' }));
  fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }));
  expect(screen.getByRole('heading', { name: '스티커를 골라주세요' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '케이크 스티커' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  unmount();
  expectAllUrlsReleased();
});

const openRecordedDefault = async () => {
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  return screen.findByAltText('기록에 적용한 스티커');
};

it('기본 스티커에서 뒤로 가면 선택했던 카테고리를 복원하고 변경 후에도 폼을 유지한다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '쇼핑' }));
  fireEvent.click(screen.getByRole('button', { name: '선물 스티커' }));
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  await screen.findByAltText('기록에 적용한 스티커');
  fireEvent.change(screen.getByRole('textbox', { name: '메모' }), {
    target: { value: '방문 메모' },
  });
  fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }));
  expect(screen.getByRole('button', { name: '쇼핑' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: '선물 스티커' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  fireEvent.click(screen.getByRole('button', { name: '반지 스티커' }));
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  await screen.findByRole('textbox', { name: '메모' });
  expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('방문 메모');
});

it.each([false, true])(
  '앱 여부가 %s이면 촬영 메뉴를 구분하고 취소 시 기록을 유지한다',
  async (isApp) => {
    jest.mocked(isNativeApp).mockReturnValue(isApp);
    render(<StickerRecordFlow onClose={mockClose} />);
    const sticker = await openRecordedDefault();
    fireEvent.change(screen.getByRole('textbox', { name: '메모' }), {
      target: { value: '유지할 메모' },
    });
    fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
    const sheet = screen.getByRole('dialog', { name: '이미지 변경' });
    if (isApp) expect(within(sheet).getByRole('button', { name: '사진찍기' })).toBeEnabled();
    else expect(within(sheet).queryByRole('button', { name: '사진찍기' })).not.toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: '이미지 가져오기' })).toBeEnabled();
    expect(within(sheet).getByRole('button', { name: '기본 스티커로 기록하기' })).toBeEnabled();
    fireEvent.click(within(sheet).getByRole('button', { name: '변경 취소' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByAltText('기록에 적용한 스티커')).toBe(sticker);
    expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('유지할 메모');
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  }
);

it.each(['escape', 'outside'])(
  '이미지 변경 시트를 %s로 닫아도 기록 화면을 유지한다',
  async (method) => {
    const { container } = render(<StickerRecordFlow onClose={mockClose} />);
    await openRecordedDefault();
    fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
    if (method === 'escape') fireEvent.keyDown(window, { key: 'Escape' });
    else fireEvent.pointerDown(container.querySelector('[data-slot="overlay"]')!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByAltText('기록에 적용한 스티커')).toBeVisible();
  }
);

it('이미지 변경의 자르기에서도 X는 종료 확인을 열고 계속 작성하면 편집과 금액을 유지한다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  const sticker = await openRecordedDefault();
  const input = screen.getByLabelText('사진 가져오기');
  const click = jest.spyOn(input, 'click');
  fireEvent.change(screen.getByRole('textbox', { name: '금액' }), { target: { value: '5500' } });
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '이미지 가져오기' }));
  expect(click).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByAltText('기록에 적용한 스티커')).toBeVisible();
  selectPhoto();
  expect(screen.getByRole('heading', { name: '사진 자르기' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '변경 취소' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '뒤로 가기' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경 종료' }));
  fireEvent.click(screen.getByRole('button', { name: '계속하기' }));
  expect(screen.getByRole('heading', { name: '사진 자르기' })).toBeVisible();
  loadCropImage();
  fireEvent.click(screen.getByRole('button', { name: '스티커로 만들기' }));
  await finishGalleryGeneration();
  expect(screen.getByAltText('기록에 적용한 스티커')).toBe(sticker);
  expect(screen.getByRole('textbox', { name: '금액' })).toHaveValue('5,500');
  expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(sticker.getAttribute('src'));
});

it('시트에서 기본 스티커를 바꿔도 기록 폼의 입력 내용은 유지한다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  const sticker = await openRecordedDefault();
  const download = screen.getByRole('link', { name: '스티커 PNG 다운로드' });
  const previousUrl = download.getAttribute('href');
  fireEvent.change(screen.getByRole('textbox', { name: '메모' }), {
    target: { value: '방문 메모' },
  });
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '케이크 스티커' }));
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  await waitFor(() => expect(download).not.toHaveAttribute('href', previousUrl));
  expect(sticker).toHaveAttribute('src', 'cake.png');
  expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('방문 메모');
  expect(URL.revokeObjectURL).toHaveBeenCalledWith(previousUrl);
});

it('스티커 변경 중 X는 종료 확인을 열고 계속 작성하면 현재 선택을 유지한다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  await openRecordedDefault();
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '케이크 스티커' }));
  expect(screen.queryByRole('button', { name: '변경 취소' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '뒤로 가기' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경 종료' }));
  fireEvent.click(screen.getByRole('button', { name: '계속하기' }));
  expect(screen.getByRole('button', { name: '케이크 스티커' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  expect(mockClose).not.toHaveBeenCalled();
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
});

it('시트에서 앱 카메라를 열었다 취소하면 기존 스티커와 기록을 유지한다', async () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  jest.mocked(requestToNative).mockResolvedValue({ status: 'cancelled' });
  render(<StickerRecordFlow onClose={mockClose} />);
  const sticker = await openRecordedDefault();
  fireEvent.click(screen.getByRole('button', { name: '이미지 변경' }));
  fireEvent.click(screen.getByRole('button', { name: '사진찍기' }));
  await waitFor(() => expect(screen.getByRole('button', { name: '이미지 변경' })).toBeEnabled());
  expect(requestToNative).toHaveBeenCalledWith('captureStickerPhoto', {
    hasActiveRecord: true,
    isChangingImage: true,
  });
  expect(screen.getByAltText('기록에 적용한 스티커')).toBe(sticker);
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
});

it('사진 생성 실패 시 원본 자르기로 돌아가 다시 만들더라도 기존 입력을 유지한다', async () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  await openRecordedDefault();
  fireEvent.change(screen.getByRole('textbox', { name: '메모' }), {
    target: { value: '이전 메모' },
  });
  mockRemove.mockRejectedValueOnce(new Error('생성 실패'));
  upload();
  expect(await screen.findByRole('heading', { name: '사진 자르기' })).toBeVisible();
  expectGalleryFailureToast();
  loadCropImage();
  fireEvent.click(screen.getByRole('button', { name: '스티커로 만들기' }));
  await finishGalleryGeneration();
  expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('이전 메모');
});

it('기본 스티커를 불러오지 못하면 선택 화면에서 다시 시도할 수 있다', async () => {
  jest.mocked(fetch).mockResolvedValueOnce({ ok: false } as Response);
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('기본 스티커를 불러오지 못했어요');
  expect(composeSticker).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  await screen.findByAltText('기록에 적용한 스티커');
});

it('기본 스티커를 불러오다 닫으면 늦게 완료되어도 기록 화면을 열지 않는다', async () => {
  let finish: (response: Response) => void = () => {};
  jest.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: '이 스티커로 기록하기' }));
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('button', { name: '기록 닫고 홈으로 이동' }));
  fireEvent.click(screen.getByRole('button', { name: '나가기' }));
  expect(mockClose).toHaveBeenCalledTimes(1);
  unmount();
  await act(async () => finish({ ok: true, blob: async () => defaultStickerImage } as Response));
  expect(screen.queryByAltText('기록에 적용한 스티커')).not.toBeInTheDocument();
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

it.each([
  ['음식점', '햄버거'],
  ['편의점/마트', '사과'],
  ['취미/놀거리', '카메라'],
  ['쇼핑', '선물'],
  ['운동', '축구공'],
  ['미용/뷰티', '립스틱'],
  ['기타', '고양이'],
])('%s 카테고리의 스티커를 표시하고 선택한 뒤에만 확정할 수 있다', (category, stickerName) => {
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  fireEvent.click(screen.getByRole('button', { name: category }));
  expect(screen.queryByRole('button', { name: '커피 스티커' })).not.toBeInTheDocument();
  const stickers = screen.getByRole('group', { name: `${category} 스티커` });
  expect(within(stickers).getAllByRole('button')).toHaveLength(8);
  expect(screen.getByRole('button', { name: '이 스티커로 기록하기' })).toBeDisabled();
  fireEvent.click(within(stickers).getByRole('button', { name: `${stickerName} 스티커` }));
  expect(screen.getByRole('button', { name: '이 스티커로 기록하기' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: '카페' }));
  expect(screen.getByRole('button', { name: '커피 스티커' })).toHaveAttribute(
    'aria-pressed',
    'false'
  );
  expect(screen.getByRole('button', { name: '이 스티커로 기록하기' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '쿠키 스티커' }));
  expect(screen.getByRole('button', { name: '이 스티커로 기록하기' })).toBeEnabled();
});

it('기본 스티커 선택 화면에는 뒤로가기 없이 종료 X만 제공한다', () => {
  render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  expect(screen.queryByRole('button', { name: '뒤로 가기' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '변경 취소' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '기록 닫고 홈으로 이동' }));
  expect(screen.getByRole('dialog', { name: '기록 작성을 그만둘까요?' })).toBeVisible();
  expect(mockClose).not.toHaveBeenCalled();
});

it('기록 진입과 기본 스티커 탐색에서는 모델을 준비하지 않고 이탈 시 자원을 정리한다', () => {
  const { unmount } = render(<StickerRecordFlow onClose={mockClose} />);
  fireEvent.click(screen.getByRole('button', { name: '기본 스티커로 기록하기' }));
  expect(prepareStickerBackground).not.toHaveBeenCalled();
  expect(mockRemove).not.toHaveBeenCalled();
  unmount();
  expect(disposeStickerBackground).toHaveBeenCalledTimes(1);
});
