import { useMap } from '@vis.gl/react-google-maps';

import { useVisitedPlaceStickersQuery } from '@/features/map/apis/hooks/useVisitedPlaceStickersQuery';
import { SELECTED_PLACE_MAP_ZOOM } from '@/features/map/constants';
import { useFocusMapOnPosition } from '@/features/map/hooks/useFocusMapOnPosition';
import { useHomeBottomSheetStore } from '@/features/map/stores/homeBottomSheetStore';
import { useMapCategoryFilterStore } from '@/features/map/stores/mapCategoryFilterStore';
import type { MapSticker as MapStickerData } from '@/features/map/types';
import { ANALYTICS_EVENTS, trackEvent } from '@/shared/lib/analytics';

import MapSticker from './MapSticker';

/** 소비 기록이 있는 방문 장소를 지도 스티커로 렌더링합니다. */
export default function MapStickers() {
  const map = useMap();
  const focusMap = useFocusMapOnPosition(map);
  const { stickers } = useVisitedPlaceStickersQuery();
  const activeSheet = useHomeBottomSheetStore((state) => state.activeSheet);
  const showSelectedPlace = useHomeBottomSheetStore((state) => state.showSelectedPlace);
  const selectedCategory = useMapCategoryFilterStore((state) => state.selectedCategory);
  const selectedStickerId = activeSheet.type === 'selectedPlace' ? activeSheet.stickerId : null;
  const visibleStickers = selectedCategory
    ? stickers.filter(({ place }) => place.category === selectedCategory)
    : stickers;
  const nonLikedStickers = visibleStickers.filter(({ isLiked }) => !isLiked);
  if (activeSheet.type === 'recommendation' || activeSheet.type === 'recommendationPlace')
    return null;

  const handleStickerSelect = (sticker: MapStickerData) => {
    trackEvent(ANALYTICS_EVENTS.mapStickerClicked, { category: sticker.place.category });
    showSelectedPlace(sticker.id);
    focusMap(sticker.position, SELECTED_PLACE_MAP_ZOOM);
  };

  return (
    <>
      {nonLikedStickers.map((sticker) => (
        <MapSticker
          key={sticker.id}
          sticker={sticker}
          isSelected={sticker.id === selectedStickerId}
          onSelect={() => handleStickerSelect(sticker)}
        />
      ))}
    </>
  );
}
