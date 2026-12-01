export const VISITED_PLACE_MARKERS_QUERY_PATH = '/v1/consumptions/visited-places';

type QueryWithKey = {
  queryKey: readonly unknown[];
};

/** 소비 기록 변경 시 함께 갱신해야 하는 소비·리포트 쿼리인지 확인합니다. */
export const isConsumptionRelatedQuery = ({ queryKey }: QueryWithKey) => {
  const [key] = queryKey;

  return (
    typeof key === 'string' &&
    (key.startsWith('/v1/consumptions') ||
      key === '/v1/reports/current' ||
      key === '/v2/reports/sticker-board' ||
      key === '/v1/places/visited/search' ||
      key === '/v1/places/likes' ||
      key === '/v1/recommendations/nearby-places')
  );
};
