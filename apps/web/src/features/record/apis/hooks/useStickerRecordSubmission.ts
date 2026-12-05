import { getAnalyticsErrorType } from '@chapchap/shared/analytics';
import { useEffect, useRef, useState } from 'react';

import type { ConsumptionSaveRequest } from '@/features/record/apis/dto';
import { resolveStickerRecordMediaId } from '@/features/record/apis/services/resolveStickerRecordMediaId';
import type { StickerRecordDraft, StickerRecordMedia } from '@/features/record/types';
import {
  createStickerConsumptionRequest,
  validateStickerRecordDraft,
} from '@/features/record/utils/createStickerConsumptionRequest';
import {
  getRecordAnalyticsSessionId,
  recordAnalytics,
} from '@/shared/lib/analytics/record/recordAnalytics';

type UseStickerRecordSubmissionParams = {
  trackCreation?: boolean;
  save: (request: ConsumptionSaveRequest) => Promise<unknown>;
  errorMessage: string;
  onSuccess?: () => void;
};

/** 생성·수정 폼의 검증, 미디어 준비, 중복 제출 방지와 요청 수명을 함께 관리합니다. */
export const useStickerRecordSubmission = ({
  save,
  trackCreation = false,
  errorMessage,
  onSuccess,
}: UseStickerRecordSubmissionParams) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const isPendingRef = useRef(false);
  const isMountedRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      controllerRef.current?.abort();
    };
  }, []);

  const submit = async (media: StickerRecordMedia, draft: StickerRecordDraft) => {
    if (isPendingRef.current) return;
    isPendingRef.current = true;
    setIsSubmitting(true);
    setSubmitError('');
    const analyticsSessionId = trackCreation ? getRecordAnalyticsSessionId() : null;
    let analyticsFailureStage: 'validation' | 'upload' | 'unknown' = 'validation';
    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      validateStickerRecordDraft(draft);
      analyticsFailureStage = 'upload';
      const mediaId = await resolveStickerRecordMediaId(media, controller.signal);
      controller.signal.throwIfAborted();
      const request = createStickerConsumptionRequest(draft, mediaId);
      analyticsFailureStage = 'unknown';
      await save(request);
      if (isMountedRef.current) onSuccess?.();
    } catch (error) {
      if (!controller.signal.aborted && analyticsSessionId)
        recordAnalytics(
          { operation: 'failed', errorType: getAnalyticsErrorType(error, analyticsFailureStage) },
          analyticsSessionId
        );
      if (isMountedRef.current && !controller.signal.aborted) {
        const serverMessage = (error as { response?: { data?: { message?: unknown } } } | null)
          ?.response?.data?.message;
        setSubmitError(
          typeof serverMessage === 'string' && serverMessage
            ? serverMessage
            : error instanceof Error
              ? error.message
              : errorMessage
        );
      }
    } finally {
      isPendingRef.current = false;
      controllerRef.current = null;
      if (isMountedRef.current) setIsSubmitting(false);
    }
  };

  return { submit, isSubmitting, submitError };
};
