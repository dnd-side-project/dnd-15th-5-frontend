import { recognizeReceipt } from '@/features/record/apis/clients';
import { releaseTemporaryImage } from '@/native/image/temporaryImageFiles';
import { normalizeReceiptImage } from '@/native/receipt/normalizeReceiptImage';

import { processReceiptImage } from './processReceiptImage';

jest.mock('@/features/record/apis/clients', () => ({ recognizeReceipt: jest.fn() }));
jest.mock('@/native/receipt/normalizeReceiptImage', () => ({ normalizeReceiptImage: jest.fn() }));
jest.mock('@/native/image/temporaryImageFiles', () => ({ releaseTemporaryImage: jest.fn() }));

const mockRecognizeReceipt = jest.mocked(recognizeReceipt);
const mockNormalizeReceiptImage = jest.mocked(normalizeReceiptImage);

describe('processReceiptImage', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('정규화된 영수증을 OCR로 보내고 이미지 URI와 인식 결과를 반환한다', async () => {
    const image = { uri: 'file://original.jpg', width: 2000, height: 3000 };
    mockNormalizeReceiptImage.mockResolvedValue({ uri: 'file://normalized.jpg' });
    mockRecognizeReceipt.mockResolvedValue({
      receiptImageId: 15,
      storeName: '카페 차차',
      amount: 12000,
    });

    const { signal } = new AbortController();
    const processing = processReceiptImage(image, signal);
    await jest.runAllTimersAsync();

    await expect(processing).resolves.toEqual({
      uri: 'file://normalized.jpg',
      receiptImageId: 15,
      storeName: '카페 차차',
      amount: 12000,
    });
    expect(mockRecognizeReceipt).toHaveBeenCalledWith('file://normalized.jpg', signal);
    expect(releaseTemporaryImage).not.toHaveBeenCalled();
  });

  it('OCR 실패 시 정규화 파일을 정리하고 원래 오류를 반환한다', async () => {
    mockNormalizeReceiptImage.mockResolvedValue({ uri: 'file://normalized.jpg' });
    mockRecognizeReceipt.mockRejectedValue(new Error('OCR failed'));
    const processing = processReceiptImage(
      { uri: 'file://original.jpg', width: 100, height: 100 },
      new AbortController().signal
    );
    const assertion = expect(processing).rejects.toThrow('OCR failed');
    await jest.runAllTimersAsync();
    await assertion;
    expect(releaseTemporaryImage).toHaveBeenCalledWith('file://normalized.jpg');
    expect(releaseTemporaryImage).not.toHaveBeenCalledWith('file://original.jpg');
  });

  it('정규화가 취소 이후 완료되면 변환 파일을 정리하고 OCR을 시작하지 않는다', async () => {
    const controller = new AbortController();
    let resolveImage: (result: { uri: string }) => void = () => {};
    mockNormalizeReceiptImage.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveImage = resolve;
      })
    );
    const processing = processReceiptImage(
      { uri: 'file://original.jpg', width: 100, height: 100 },
      controller.signal
    );
    const assertion = expect(processing).rejects.toHaveProperty('name', 'AbortError');

    controller.abort();
    resolveImage({ uri: 'file://normalized.jpg' });
    await assertion;
    expect(mockRecognizeReceipt).not.toHaveBeenCalled();
    expect(releaseTemporaryImage).toHaveBeenCalledWith('file://normalized.jpg');
    expect(jest.getTimerCount()).toBe(0);
  });
});
