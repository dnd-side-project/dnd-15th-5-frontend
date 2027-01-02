import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

import type { ApiResponse, ConsumptionSaveRequest } from '@/features/record/apis/dto';
import { useCreateConsumption } from '@/features/record/apis/mutations';
import {
  isConsumptionRelatedQuery,
  VISITED_PLACE_MARKERS_QUERY_PATH,
} from '@/shared/apis/isConsumptionRelatedQuery';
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
 * 소비 기록이 저장되면 지도 홈으로 이동하고 관련 서버 상태는 백그라운드에서 갱신한다.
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
      onSuccess: (_response, { data: request }) => {
        recordAnalytics(
          {
            operation: 'completed',
            method: request.receiptImageId ? 'receipt' : 'manual',
            stickerType: request.stickerItemId ? 'basic' : 'custom',
          },
          analyticsSessionId.current
        );
        if (!mounted.current) {
          void queryClient.invalidateQueries({ predicate: isConsumptionRelatedQuery });
          return;
        }

        const savedAt = Date.now();
        const visitedPlaces = { queryKey: [VISITED_PLACE_MARKERS_QUERY_PATH], exact: true };
        // 홈의 완료 처리는 저장 전에 시작된 응답을 재사용하면 안 된다.
        void queryClient.cancelQueries(visitedPlaces);
        void queryClient.invalidateQueries({ ...visitedPlaces, refetchType: 'none' });
        void queryClient.invalidateQueries({
          predicate: (query) =>
            isConsumptionRelatedQuery(query) &&
            !(
              query.queryKey.length === 1 && query.queryKey[0] === VISITED_PLACE_MARKERS_QUERY_PATH
            ),
        });
        navigate(ROUTE_PATHS.home, {
          replace: true,
          state: {
            savedAt,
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
          message: error.response?.data?.message || CREATE_CONSUMPTION_ERROR_MESSAGE,
        });
      },
    },
  });

  return {
    createConsumptionAsync: (request: ConsumptionSaveRequest) => {
      analyticsSessionId.current = getRecordAnalyticsSessionId();
      return mutation.mutateAsync({ data: request });
    },
  };
};
