import { Map } from '@vis.gl/react-google-maps';
import { useState } from 'react';

import CurrentLocationButton from '@/features/map/components/current-location/CurrentLocationButton';
import CurrentLocationCameraController from '@/features/map/components/current-location/CurrentLocationCameraController';
import CurrentLocationMarker from '@/features/map/components/current-location/CurrentLocationMarker';
import RecommendationMapMarkers from '@/features/map/components/RecommendationMapMarkers';
import MapStickers from '@/features/map/components/stickers/MapStickers';
import { LOCATION_SELECTION_MAP_ZOOM, MAP_DEFAULT_ZOOM } from '@/features/map/constants';
import { useCurrentPosition } from '@/features/map/hooks/useCurrentPosition';
import { useMapSelectionAddress } from '@/features/map/hooks/useMapSelectionAddress';
import { useHomeBottomSheetStore } from '@/features/map/stores/homeBottomSheetStore';
import { useLocationSelectionStore } from '@/features/map/stores/locationSelectionStore';
import { useMapViewportStore } from '@/features/map/stores/mapViewportStore';
import { GOOGLE_MAPS_MAP_ID } from '@/shared/lib/env';

import MapFocusController from './MapFocusController';

/**
 * 현재 위치를 표시하는 지도 화면.
 *
 * 지도 스크립트는 `GoogleMapsProvider`가 로드하므로, 이 컴포넌트는 해당 Provider 하위에서만 동작한다.
 * 높이가 정해진 부모가 필요하다(`h-full`을 사용하므로 부모에 명시적 높이가 없으면 지도가 보이지 않는다).
 */
export default function GoogleMapView({
  isSelectingLocation = false,
  isInteractionLocked = false,
}: {
  isSelectingLocation?: boolean;
  isInteractionLocked?: boolean;
}) {
  const { position, isLoading, error, requestPosition } = useCurrentPosition();
  const [showLocationError, setShowLocationError] = useState(false);
  const activeSheetType = useHomeBottomSheetStore((state) => state.activeSheet.type);
  const showHome = useHomeBottomSheetStore((state) => state.showHome);
  const showRecommendation = useHomeBottomSheetStore((state) => state.showRecommendation);
  const mapCenter = useMapViewportStore((state) => state.center);
  const setMapCenter = useMapViewportStore((state) => state.setCenter);
  const updateSelectionAddress = useMapSelectionAddress();
  const clearDraftSelection = useLocationSelectionStore((state) => state.clearDraftSelection);

  const handleMapCenterChanged = () => {
    if (isSelectingLocation && !isInteractionLocked) {
      clearDraftSelection();
    }
  };

  const handleMapIdle = (map: google.maps.Map) => {
    if (isInteractionLocked) return;
    const center = map.getCenter()?.toJSON();
    if (!center) return;
    setMapCenter(center);

    if (isSelectingLocation) {
      updateSelectionAddress(center);
    }
  };

  const handleMapClick = () => {
    setShowLocationError(false);
    if (activeSheetType === 'recommendationPlace') {
      showRecommendation();
      return;
    }
    if (activeSheetType === 'selectedPlace' || activeSheetType === 'likedRecommendation') {
      showHome();
    }
  };

  const handleCurrentPositionRequest = () => {
    setShowLocationError(true);
    void requestPosition();
  };

  const locationErrorMessage = error?.message ?? null;

  return (
    <Map
      className="mp-block h-full w-full"
      mapId={GOOGLE_MAPS_MAP_ID}
      defaultCenter={mapCenter}
      defaultZoom={isSelectingLocation ? LOCATION_SELECTION_MAP_ZOOM : MAP_DEFAULT_ZOOM}
      gestureHandling={isInteractionLocked ? 'none' : 'greedy'}
      keyboardShortcuts={!isInteractionLocked}
      disableDefaultUI
      clickableIcons={false}
      onClick={handleMapClick}
      onCenterChanged={handleMapCenterChanged}
      onIdle={(event) => handleMapIdle(event.map)}
    >
      <CurrentLocationCameraController
        isAutomaticPanEnabled={!isSelectingLocation && activeSheetType === 'home'}
        position={position}
      />
      <CurrentLocationMarker position={position} />
      {!isSelectingLocation && (
        <>
          <MapFocusController />
          <MapStickers />
          <RecommendationMapMarkers />
        </>
      )}
      {!isSelectingLocation &&
        activeSheetType !== 'recommendation' &&
        activeSheetType !== 'recommendationPlace' && (
          <CurrentLocationButton
            position={position}
            isLoading={isLoading}
            errorMessage={showLocationError ? locationErrorMessage : null}
            onRequestPosition={handleCurrentPositionRequest}
          />
        )}
    </Map>
  );
}
