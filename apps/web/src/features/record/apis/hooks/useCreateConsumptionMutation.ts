import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

import type { ApiResponse, ConsumptionSaveRequest } from '@/features/record/apis/dto';
import { useCreateConsumption } from '@/features/record/apis/mutations';
import { isConsumptionRelatedQuery } from '@/shared/apis/isConsumptionRelatedQuery';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import {
  getRecordAnalyticsSessionId,
  recordAnalytics,
} from '@/shared/lib/analytics/record/recordAnalytics';
import { useToast } from '@/shared/ui/toast';

import type { AxiosError } from 'axios';

const CREATE_CONSUMPTION_ERROR_MESSAGE =
  '소비 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';

/**
 * 소비 기록을 저장하고 관련 서버 상태를 갱신한 뒤 지도 홈으로 이동한다.
 *
 * 방금 등록한 장소를 지도 홈에서 바로 포커스·안내할 수 있도록 장소명·좌표를
 * 홈 라우트 state로 함께 전달한다. 완료 안내는 지도 홈이 해당 장소의 방문 횟수를
 * 확인한 뒤 표시하므로 여기서는 Toast를 띄우지 않는다.
 */
export const useCreateConsumptionMutation = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const mounted = useRef(false);
  const analyticsSessionId = useRef<string | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const mutation = useCreateConsumption({
    mutation: {
      onSuccess: async (_response, { data: request }) => {
        recordAnalytics(
          {
            operation: 'completed',
            method: request.receiptImageId ? 'receipt' : 'manual',
            stickerType: request.stickerItemId ? 'basic' : 'custom',
          },
          analyticsSessionId.current
        );
        await queryClient.invalidateQueries({
          predicate: isConsumptionRelatedQuery,
        });
        if (!mounted.current) return;
        navigate(ROUTE_PATHS.home, {
          replace: true,
          state: {
            createdPlace: {
              placeName: request.placeName,
              latitude: request.latitude,
              longitude: request.longitude,
            },
          },
        });
      },
      onError: (error: AxiosError<ApiResponse>) => {
        if (!mounted.current) return;
        showToast({
          type: 'error',
          message: error.response?.data.message || CREATE_CONSUMPTION_ERROR_MESSAGE,
        });
      },
    },
  });

  return {
    createConsumption: (request: ConsumptionSaveRequest) => {
      analyticsSessionId.current = getRecordAnalyticsSessionId();
      mutation.mutate({ data: request });
    },
    createConsumptionAsync: (request: ConsumptionSaveRequest) => {
      analyticsSessionId.current = getRecordAnalyticsSessionId();
      return mutation.mutateAsync({ data: request });
    },
    isCreatingConsumption: mutation.isPending,
  };
};
