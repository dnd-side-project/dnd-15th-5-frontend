import { File } from 'expo-file-system';

import { authenticatedRequest } from '@/native/api';
import { createAbortError } from '@/shared/utils/waitForAbortableOperation';

import type {
  ConsumptionCreateRequest,
  ConsumptionCreateResponse,
  ReceiptOcrResponse,
} from './types';

// NOTE: 이미지 업로드, 공유 인증 갱신 대기, 401 재요청에 하나의 제한을 적용합니다.
export const RECEIPT_OCR_TIMEOUT_MS = 30_000;

/** 정규화한 영수증 이미지를 OCR 처리한다. */
export const recognizeReceipt = async (receiptImageUri: string, signal: AbortSignal) => {
  if (signal.aborted) throw createAbortError();

  const receiptImage = new File(receiptImageUri);
  const formData = new FormData();
  formData.append('receiptImage', receiptImage, receiptImage.name || 'receipt.jpg');

  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, RECEIPT_OCR_TIMEOUT_MS);
  signal.addEventListener('abort', cancel);
  try {
    const receipt = await authenticatedRequest<ReceiptOcrResponse>('/consumptions/receipt-ocr', {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
    if (controller.signal.aborted) throw createAbortError();
    return receipt;
  } catch (error) {
    if (signal.aborted) throw createAbortError();
    if (controller.signal.aborted) {
      throw new Error('영수증 인식 시간이 지났어요. 다시 시도해 주세요.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
};

/** 사용자가 확인한 장소와 소비 정보를 최종 저장한다. */
export const createConsumption = (request: ConsumptionCreateRequest) =>
  authenticatedRequest<ConsumptionCreateResponse>('/consumptions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
