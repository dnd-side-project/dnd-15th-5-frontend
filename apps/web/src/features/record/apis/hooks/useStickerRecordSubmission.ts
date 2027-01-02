import { getAnalyticsErrorType } from '@chapchap/shared/analytics';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useEffect, useRef, useState } from 'react';

import type { ApiResponse, ConsumptionSaveRequest } from '@/features/record/apis/dto';
import {
  getStickerCatalogQueryOptions,
  resolveStickerRecordMediaId,
} from '@/features/record/apis/services/resolveStickerRecordMediaId';
import type { StickerRecordDraft, StickerRecordMedia } from '@/features/record/types';
import {
  createStickerConsumptionRequest,
  type StickerRecordMediaId,
  validateStickerRecordDraft,
} from '@/features/record/utils/createStickerConsumptionRequest';
import { isConsumptionRelatedQuery } from '@/shared/apis/isConsumptionRelatedQuery';
import {
  getRecordAnalyticsSessionId,
  recordAnalytics,
} from '@/shared/lib/analytics/record/recordAnalytics';

import type { AxiosError } from 'axios';

const IMAGE_NOT_FOUND = 'CONSUMPTION021';
const IMAGE_ALREADY_ATTACHED = 'CONSUMPTION022';
const IMAGE_EXPIRED = 'CONSUMPTION023';

type UseStickerRecordSubmissionParams = {
  trackCreation?: boolean;
  save: (request: ConsumptionSaveRequest) => Promise<unknown>;
  errorMessage: string;
  onSuccess?: () => void;
};

type UploadedPhoto = {
  image: Blob;
  mediaId: StickerRecordMediaId;
  expiresAt: number;
  isSaveUnconfirmed?: boolean;
};

/** 생성·수정 폼의 검증, 미디어 준비, 중복 제출 방지와 요청 수명을 함께 관리합니다. */
export const useStickerRecordSubmission = ({
  save,
  trackCreation = false,
  errorMessage,
  onSuccess,
}: UseStickerRecordSubmissionParams) => {
  const queryClient = useQueryClient();
  const uploaded = useRef<UploadedPhoto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitBlocked, setIsSubmitBlocked] = useState(false);
  const submissionStatus = useRef<'idle' | 'pending' | 'blocked'>('idle');
  const isMountedRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      controllerRef.current?.abort();
      uploaded.current = null;
    };
  }, []);

  const submit = async (media: StickerRecordMedia, draft: StickerRecordDraft) => {
    if (submissionStatus.current !== 'idle') return;
    submissionStatus.current = 'pending';
    setIsSubmitting(true);
    setSubmitError('');
    const analyticsSessionId = trackCreation ? getRecordAnalyticsSessionId() : null;
    let analyticsFailureStage: 'validation' | 'upload' | 'unknown' = 'validation';
    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      validateStickerRecordDraft(draft);
      const cached = uploaded.current;
      let mediaId: StickerRecordMediaId;
      if (
        media.source === 'photo' &&
        cached?.image === media.image &&
        (cached.isSaveUnconfirmed || cached.expiresAt > Date.now())
      ) {
        mediaId = cached.mediaId;
      } else {
        analyticsFailureStage = 'upload';
        uploaded.current = null;
        const resolved = await resolveStickerRecordMediaId(media, controller.signal, queryClient);
        controller.signal.throwIfAborted();
        mediaId = resolved.mediaId;
        if (media.source === 'photo' && resolved.expiresAt !== undefined) {
          uploaded.current = { image: media.image, mediaId, expiresAt: resolved.expiresAt };
        }
      }
      const request = createStickerConsumptionRequest(draft, mediaId);
      analyticsFailureStage = 'unknown';
      await save(request);
      uploaded.current = null;
      if (isMountedRef.current) onSuccess?.();
    } catch (error) {
      if (!controller.signal.aborted && analyticsSessionId)
        recordAnalytics(
          { operation: 'failed', errorType: getAnalyticsErrorType(error, analyticsFailureStage) },
          analyticsSessionId
        );
      if (isMountedRef.current && !controller.signal.aborted) {
        const response = (error as AxiosError<ApiResponse> | null)?.response;
        const code = response?.data?.code;
        if (analyticsFailureStage === 'unknown') {
          if (code === IMAGE_ALREADY_ATTACHED) {
            uploaded.current = null;
            submissionStatus.current = 'blocked';
            setIsSubmitBlocked(true);
            setSubmitError(
              '이미 기록에 연결된 사진이에요. 기록 목록에서 저장 여부를 확인해주세요.'
            );
            void queryClient.invalidateQueries({
              predicate: isConsumptionRelatedQuery,
              refetchType: 'none',
            });
            return;
          }
          if (code === IMAGE_NOT_FOUND || code === IMAGE_EXPIRED) {
            uploaded.current = null;
          } else if (
            uploaded.current &&
            isAxiosError(error) &&
            (!response || response.status >= 500)
          ) {
            // 응답 유실로 저장됐을 수 있으므로 서버가 ID를 거절할 때까지 같은 ID를 사용한다.
            uploaded.current.isSaveUnconfirmed = true;
          }
        }
        const serverMessage = response?.data?.message;
        setSubmitError(
          typeof serverMessage === 'string' && serverMessage
            ? serverMessage
            : error instanceof Error
              ? error.message
              : errorMessage
        );
      }
    } finally {
      if (submissionStatus.current === 'pending') submissionStatus.current = 'idle';
      controllerRef.current = null;
      if (isMountedRef.current) setIsSubmitting(false);
    }
  };

  const prefetchDefaultStickers = () =>
    void queryClient.prefetchQuery(getStickerCatalogQueryOptions());

  return { submit, isSubmitting, isSubmitBlocked, submitError, prefetchDefaultStickers };
};
