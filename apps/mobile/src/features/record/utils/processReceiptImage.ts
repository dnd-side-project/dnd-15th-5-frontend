import { recognizeReceipt } from '@/features/record/apis/clients';
import { MINIMUM_RECEIPT_SCAN_DURATION_MS } from '@/features/record/constants';
import { releaseTemporaryImage } from '@/native/image/temporaryImageFiles';
import { normalizeReceiptImage } from '@/native/receipt/normalizeReceiptImage';
import {
  createAbortError,
  waitForAbortableOperation,
} from '@/shared/utils/waitForAbortableOperation';

/** OCR 실패·취소 시 변환 파일을 정리합니다. 성공한 파일의 소유권은 호출자에게 넘깁니다. */
export const processReceiptImage = async (
  image: Parameters<typeof normalizeReceiptImage>[0],
  signal: AbortSignal
) => {
  if (signal.aborted) throw createAbortError();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const minimumDuration = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, MINIMUM_RECEIPT_SCAN_DURATION_MS);
  });
  let normalizedUri: string | undefined;

  const recognizeImage = async () => {
    const normalizedImage = await normalizeReceiptImage(image);
    normalizedUri = normalizedImage.uri;
    if (signal.aborted) throw createAbortError();

    const recognizedReceipt = await recognizeReceipt(normalizedImage.uri, signal);
    return { ...recognizedReceipt, uri: normalizedImage.uri };
  };

  try {
    const receipt = await recognizeImage().finally(() =>
      waitForAbortableOperation(minimumDuration, signal)
    );
    if (signal.aborted) throw createAbortError();
    return receipt;
  } catch (error) {
    releaseTemporaryImage(normalizedUri);
    throw error;
  } finally {
    clearTimeout(timer);
  }
};
