import { useContext, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import {
  toShopSearchResult,
  useOpenVisitedPlaceOnMap,
  useVisitedPlaceStickersQuery,
} from '@/features/map';
import { useHomeBottomSheetStore } from '@/features/map/stores/homeBottomSheetStore';
import { useConsumptionReturnTarget } from '@/features/record/apis/hooks/useConsumptionReturnTarget';
import ConsumptionRecordActions from '@/features/record/components/ConsumptionRecordActions';
import ConsumptionSticker from '@/features/record/components/ConsumptionSticker';
import { ShopDetail } from '@/features/shop';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import { RouteHistoryContext } from '@/shared/lib/route-history';
import { BackButton } from '@/shared/ui/back-button';
import {
  getConsumptionScrollDate,
  getConsumptionScrollId,
  getConsumptionListReturn,
  getConsumptionReturnEntryKey,
  getConsumptionReturnScrollTop,
} from '@/shared/utils/consumptionNavigation';
import { getRecordShopFromLocationState } from '@/shared/utils/recordNavigation';

const DETAIL_ENTER_DURATION_MS = 160;
const DETAIL_ENTER_OFFSET_PX = 8;
const DETAIL_ENTER_EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

type ShopDetailPageState = {
  fromMapSheet?: boolean;
};

/** 가게 상세에 기록별 스티커와 수정·삭제 동작을 연결하고 목록 복귀 위치와 지도 포커스를 복원합니다. */
export default function ShopDetailPage() {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.placeDetail);
  const navigate = useNavigate();
  const location = useLocation();
  const previousLocation = useContext(RouteHistoryContext);
  const fromMapSheet = (location.state as ShopDetailPageState | null)?.fromMapSheet === true;
  const { shopId } = useParams();
  const selectedSheet = useHomeBottomSheetStore((state) => state.activeSheet);
  const mapEntrySource =
    selectedSheet.type === 'selectedPlace' && selectedSheet.stickerId === shopId
      ? (selectedSheet.entrySource ?? 'map')
      : 'map';
  const pageRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const placeId = Number(shopId);
  const returnTarget = useConsumptionReturnTarget({
    consumptionId: getConsumptionScrollId(location.state),
    fallbackDate: getConsumptionScrollDate(location.state),
    placeId,
  });
  const { openVisitedPlaceOnMap } = useOpenVisitedPlaceOnMap();
  const { stickers } = useVisitedPlaceStickersQuery();
  const recordShop =
    getRecordShopFromLocationState(location.state) ??
    toShopSearchResult(stickers.find(({ id }) => id === shopId));

  useLayoutEffect(() => {
    if (!fromMapSheet || prefersReducedMotion) return;
    const animation = pageRef.current?.animate?.(
      [
        { opacity: 0, transform: `translateY(${DETAIL_ENTER_OFFSET_PX}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: DETAIL_ENTER_DURATION_MS, easing: DETAIL_ENTER_EASING }
    );
    return () => animation?.cancel();
  }, [fromMapSheet, prefersReducedMotion, shopId]);

  const focusThisShopOnMap = async () => {
    if (!shopId) return;
    await openVisitedPlaceOnMap(shopId);
  };

  const handleViewOnMap = async () => {
    await focusThisShopOnMap();
    navigate(ROUTE_PATHS.home);
  };

  const handleBack = async () => {
    const listReturn = getConsumptionListReturn(location.state);
    if (listReturn) {
      const isPreviousEntry =
        previousLocation &&
        `${previousLocation.pathname}${previousLocation.search}` === listReturn.returnTo &&
        listReturn.returnEntryKey &&
        (previousLocation.key === listReturn.returnEntryKey ||
          getConsumptionReturnEntryKey(previousLocation.state) === listReturn.returnEntryKey);
      if (isPreviousEntry) {
        navigate(-1);
      } else {
        navigate(listReturn.returnTo, { replace: true, state: listReturn.returnState });
      }
      return;
    }

    // NOTE: 뒤로 가기로 홈에 돌아왔을 때도 이 매장의 바텀시트가 뜨므로, 지도 포커스도 함께 맞춘다.
    // 되돌아갈 히스토리가 없어 홈으로 직접 이동하는 경우도 마찬가지다.
    await focusThisShopOnMap();

    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === 'number' && historyIndex > 0) {
      navigate(-1);
      return;
    }

    navigate(ROUTE_PATHS.home, { replace: true });
  };

  return (
    <ConsumptionRecordActions>
      {(actions) => (
        <main ref={pageRef}>
          <ShopDetail
            {...actions}
            analyticsEntrySource={
              getConsumptionListReturn(location.state)
                ? 'history'
                : previousLocation?.pathname.startsWith('/report')
                  ? 'report'
                  : mapEntrySource
            }
            placeId={placeId}
            recordShop={recordShop}
            {...returnTarget}
            restoreScrollTop={getConsumptionReturnScrollTop(location.state)}
            renderVisitSticker={(consumptionId) => (
              <ConsumptionSticker consumptionId={consumptionId} size="large" />
            )}
            onViewOnMap={() => void handleViewOnMap()}
            headerContent={<BackButton onClick={() => void handleBack()} />}
          />
        </main>
      )}
    </ConsumptionRecordActions>
  );
}
