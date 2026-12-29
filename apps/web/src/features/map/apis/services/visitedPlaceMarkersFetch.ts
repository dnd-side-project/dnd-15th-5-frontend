import { VISITED_PLACE_MARKERS_QUERY_PATH } from '@/shared/apis/isConsumptionRelatedQuery';

import type { Query, QueryCacheNotifyEvent } from '@tanstack/react-query';

const fetchedAtByQuery = new WeakMap<Pick<Query, 'queryKey'>, number>();

/** 홈 방문 장소의 서버 응답 시각을 좋아요 등의 수동 캐시 갱신과 별도로 기록합니다. */
export const trackVisitedPlaceMarkersFetch = (event: QueryCacheNotifyEvent) => {
  const { query } = event;
  if (
    event.type !== 'updated' ||
    query.queryKey.length !== 1 ||
    query.queryKey[0] !== VISITED_PLACE_MARKERS_QUERY_PATH
  ) {
    return;
  }

  const { action } = event;
  if (action.type === 'success' && !action.manual) {
    fetchedAtByQuery.set(query, Date.now());
  } else if (action.type === 'invalidate' || action.type === 'error') {
    fetchedAtByQuery.delete(query);
  }
};

export const getVisitedPlaceMarkersFetchedAt = (query: Pick<Query, 'queryKey'>) =>
  fetchedAtByQuery.get(query);
