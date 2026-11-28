import { isPastAnalyticsRecord } from '@chapchap/shared/analytics';
import { useRef } from 'react';

import type { PlaceVisitResponse } from '@/features/shop/apis/dto';
import { formatVisitAmount, formatVisitDate } from '@/features/shop/utils/formatVisit';
import { getStickerImage, StickerEyesImage } from '@/shared/assets/images/stickers';
import { useInfiniteScroll } from '@/shared/hooks/useInfiniteScroll';
import { ANALYTICS_EVENTS, trackEvent } from '@/shared/lib/analytics';
import { useAnalyticsImpression } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import type { ConsumptionActions } from '@/shared/types/consumptionActions';
import { Button } from '@/shared/ui/button';
import { CardTitle } from '@/shared/ui/card';
import { Spinner } from '@/shared/ui/spinner';
import { StickerImage } from '@/shared/ui/sticker-image/StickerImage';
import SwipeActions from '@/shared/ui/swipe-actions/SwipeActions';
import { formatTimePeriod } from '@/shared/utils/formatTimePeriod';
import { isPositiveSafeInteger } from '@/shared/utils/isPositiveSafeInteger';

import VisitHistoryListSkeleton from './VisitHistoryListSkeleton';

import type { AnalyticsEventProperties } from '@chapchap/shared/analytics';
import type { ReactNode, RefObject } from 'react';

type VisitHistoryListProps = ConsumptionActions & {
  analyticsEntrySource?: AnalyticsEventProperties['record_detail_viewed']['entry_source'];
  placeName?: string;
  renderVisitSticker?: (consumptionId: number) => ReactNode;
  hasNextPage: boolean;
  isError: boolean;
  isFetchNextPageError: boolean;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  scrollRootRef: RefObject<HTMLElement | null>;
  visits: readonly PlaceVisitResponse[];
};

function AnalyticsVisit({
  visit,
  entrySource,
  children,
  viewed,
}: {
  visit: PlaceVisitResponse;
  entrySource?: AnalyticsEventProperties['record_detail_viewed']['entry_source'];
  children: ReactNode;
  viewed: RefObject<Set<number>>;
}) {
  const ref = useAnalyticsImpression(
    () => {
      if (
        entrySource &&
        visit.consumptionId !== undefined &&
        !viewed.current.has(visit.consumptionId)
      ) {
        viewed.current.add(visit.consumptionId);
        trackEvent(ANALYTICS_EVENTS.recordDetailViewed, {
          entry_source: entrySource,
          is_past_record: entrySource !== 'after_save' && isPastAnalyticsRecord(visit.visitedAt),
        });
      }
    },
    Boolean(entrySource && isPositiveSafeInteger(visit.consumptionId) && visit.visitedAt)
  );
  return <div ref={ref}>{children}</div>;
}

/**
 * 방문별 사진·기본 스티커와 소비 정보를 표시하고 무한 스크롤 및 수정·삭제 동작을 연결합니다.
 * 목록에 이미지 정보가 없으면 전달받은 렌더러로 기록별 스티커를 조회합니다.
 */
export default function VisitHistoryList({
  onEditRecord,
  onDeleteRecord,
  placeName,
  analyticsEntrySource,
  renderVisitSticker,
  hasNextPage,
  isError,
  isFetchNextPageError,
  isFetchingNextPage,
  isLoading,
  onLoadMore,
  onRetry,
  scrollRootRef,
  visits,
}: VisitHistoryListProps) {
  const viewedRecords = useRef(new Set<number>());
  const loadMoreRef = useInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    isLoadMoreError: isError || isFetchNextPageError,
    onLoadMore,
    rootRef: scrollRootRef,
  });

  return (
    <section aria-labelledby="visit-history-title" className="mt-8 pb-page-bottom">
      <h2 id="visit-history-title" className="text-title-02-semibold text-neutral-700">
        방문 기록
      </h2>

      {isLoading && <VisitHistoryListSkeleton />}

      {!isLoading && isError && (
        <div className="flex flex-col items-center py-8 text-body-02-regular text-neutral-500">
          방문 기록을 불러오지 못했어요.
          <Button variant="primary" size="small" className="mt-4" onClick={onRetry}>
            다시 불러오기
          </Button>
        </div>
      )}

      {!isLoading && !isError && visits.length === 0 && (
        <p className="py-10 text-center text-body-02-regular text-neutral-500">
          아직 방문 기록이 없어요.
        </p>
      )}

      {!isLoading && !isError && visits.length > 0 && (
        <ul className="mt-4 flex flex-col gap-4">
          {visits.map((visit, index) => {
            const id = visit.consumptionId;
            const period = formatTimePeriod(visit.visitedTime);
            const stickerImage = getStickerImage({
              imageId: visit.imageId,
              imageUrl: visit.imageUrl,
              itemName: visit.stickerName,
            });
            const content = (
              <div
                className="flex items-center gap-3 py-1 text-body-01-medium text-neutral-700"
                data-mp-mask=""
              >
                {stickerImage || !isPositiveSafeInteger(id) || !renderVisitSticker ? (
                  <StickerImage
                    src={stickerImage ?? StickerEyesImage}
                    alt=""
                    loading="lazy"
                    className="size-13 shrink-0 rounded-08 object-contain"
                    data-mp-block=""
                  />
                ) : (
                  renderVisitSticker(id)
                )}
                <div className="min-w-0 flex-1">
                  <CardTitle weight="semibold">{placeName?.trim() || '알 수 없는 장소'}</CardTitle>
                  <p className="mt-1 truncate text-caption-01-regular text-neutral-500">
                    <time>{formatVisitDate(visit.visitedAt)}</time>
                    {period && ` · ${period}`} · {visit.category?.trim() || '기타'}
                  </p>
                </div>
                <strong className="shrink-0 text-body-01-semibold text-neutral-900 tabular-nums">
                  {formatVisitAmount(visit.amount)}
                </strong>
              </div>
            );
            return (
              <li
                key={id ?? `${visit.visitedAt ?? 'visit'}-${index}`}
                data-visit-id={id}
                data-visit-date={visit.visitedAt?.slice(0, 10)}
              >
                <AnalyticsVisit
                  visit={visit}
                  entrySource={analyticsEntrySource}
                  viewed={viewedRecords}
                >
                  {isPositiveSafeInteger(id) && onEditRecord && onDeleteRecord ? (
                    <SwipeActions
                      label={[
                        placeName,
                        formatVisitDate(visit.visitedAt),
                        visit.visitedTime,
                        `#${id}`,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onEdit={() => onEditRecord(id, visit.visitedAt?.slice(0, 10))}
                      onDelete={() => onDeleteRecord(id)}
                    >
                      {content}
                    </SwipeActions>
                  ) : (
                    content
                  )}
                </AnalyticsVisit>
              </li>
            );
          })}
        </ul>
      )}

      <div ref={loadMoreRef} aria-hidden="true" className="h-px" />
      {isFetchingNextPage && (
        <div
          role="status"
          aria-label="방문 기록 더 불러오는 중"
          className="flex justify-center py-5"
        >
          <Spinner className="text-primary-500" />
        </div>
      )}

      {!isFetchingNextPage && isFetchNextPageError && (
        <div className="flex flex-col items-center py-5 text-body-02-regular text-neutral-500">
          다음 방문 기록을 불러오지 못했어요.
          <Button variant="primary" size="small" className="mt-3" onClick={onLoadMore}>
            다시 불러오기
          </Button>
        </div>
      )}
    </section>
  );
}
