import { Link } from 'react-router-dom';

import { GetFrequentPlacesPeriod } from '@/features/report/apis/dto';
import { useFrequentPlacesInfiniteQuery } from '@/features/report/apis/hooks/useFrequentPlacesInfiniteQuery';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import { ANALYTICS_EVENTS, trackEvent } from '@/shared/lib/analytics';
import { useAnalyticsImpression } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import { cn } from '@/shared/lib/cn';
import { StateView } from '@/shared/ui/state-view';

import FrequentShopItem from './FrequentShopItem';
import FrequentShopListSkeleton from './FrequentShopListSkeleton';

import type { ReactNode } from 'react';

type FrequentShopSummaryProps = {
  headerContent?: ReactNode;
  onShopSelect?: (placeId: number) => void;
};

const SUMMARY_SHOP_COUNT = 7;

/** 홈 바텀시트에 이번 달 방문 횟수 기준 상위 단골 가게를 요약해 보여줍니다. */
export default function FrequentShopSummary({
  headerContent,
  onShopSelect,
}: FrequentShopSummaryProps) {
  const query = useFrequentPlacesInfiniteQuery({
    period: GetFrequentPlacesPeriod.THIS_MONTH,
    size: SUMMARY_SHOP_COUNT,
  });
  const frequentPlaces = (query.data?.pages.flatMap((page) => page.data?.places ?? []) ?? []).slice(
    0,
    SUMMARY_SHOP_COUNT
  );
  const isEmpty = !query.isPending && !query.isError && frequentPlaces.length === 0;

  const analyticsRef = useAnalyticsImpression(
    () => trackEvent(ANALYTICS_EVENTS.favoriteListViewed),
    !query.isPending && !query.isError
  );
  return (
    <div
      data-analytics-private=""
      ref={analyticsRef}
      className={cn('flex flex-1 flex-col', isEmpty && 'pb-28')}
    >
      <header className="sticky top-0 z-sticky-header bg-neutral-00 pt-1">{headerContent}</header>

      <h1 data-analytics-public="" className="sr-only">
        자주 소비한 곳
      </h1>
      {!isEmpty && (
        <p
          data-analytics-public=""
          className="mt-2 text-center text-body-02-medium text-neutral-500"
        >
          이번달 가장 많이 방문했어요!
        </p>
      )}
      {query.isPending ? (
        <FrequentShopListSkeleton />
      ) : query.isError ? (
        <StateView
          variant="error"
          headingAs="h2"
          title="자주 소비한 곳을 불러오지 못했어요"
          description="잠시 후 다시 시도해주세요."
          actionLabel="다시 불러오기"
          onAction={() => void query.refetch()}
          className="my-auto"
        />
      ) : frequentPlaces.length > 0 ? (
        <ol className="flex flex-col gap-6 pt-4">
          {frequentPlaces.map((place, index) => {
            const placeId = place.placeId;
            const canSelectPlace =
              onShopSelect !== undefined &&
              typeof placeId === 'number' &&
              Number.isSafeInteger(placeId) &&
              placeId > 0;

            return (
              <FrequentShopItem
                key={placeId ?? `${place.placeName ?? 'place'}-${index}`}
                category={place.category}
                dongname={place.dongname}
                onSelect={canSelectPlace ? () => onShopSelect(placeId) : undefined}
                placeName={place.placeName}
                rank={place.rank ?? index + 1}
                thumbnailSrc={place.thumbnailUrl}
                visitCount={place.visitCount}
              />
            );
          })}
        </ol>
      ) : (
        <StateView
          variant="empty"
          headingAs="h2"
          title="아직 기록이 없어요"
          description="소비 기록을 작성하면 자주 찾는 곳을 보여드릴게요."
          actionLabel="소비 기록 작성하기"
          to={ROUTE_PATHS.record}
          className="my-auto"
        />
      )}

      {!isEmpty && (
        <Link
          data-analytics-public=""
          to={ROUTE_PATHS.frequentShopList}
          className="mt-4 mb-28 inline-flex h-8 self-center items-center justify-center rounded-full bg-neutral-100 px-4 text-body-02-medium text-neutral-600 outline-none hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-1 active:bg-neutral-300"
        >
          누적기록 보기
        </Link>
      )}
    </div>
  );
}
