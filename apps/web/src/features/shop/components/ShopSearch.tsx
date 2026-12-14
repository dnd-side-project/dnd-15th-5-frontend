import { useEffect, useState } from 'react';

import { useShopSearchQuery } from '@/features/shop/apis/hooks/useShopSearchQuery';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { recordAnalytics } from '@/shared/lib/analytics/record/recordAnalytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import { PlaceSearchInput, PlaceSearchResultList } from '@/shared/ui/place-search';

import type { ShopSearchResult } from '../types';

type ShopSearchProps = {
  onSelectShop: (shop: ShopSearchResult) => void;
};

/**
 * 장소 검색 화면의 본문. 검색어 상태를 관리하고 검색 결과를 렌더링한다.
 */
export default function ShopSearch({ onSelectShop }: ShopSearchProps) {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.recordPlaceSearch01);
  useEffect(() => {
    recordAnalytics({ operation: 'step', step: 'place_search' });
  }, []);
  const [keyword, setKeyword] = useState('');
  const { query, isLibraryLoading, isLibraryError } = useShopSearchQuery(keyword);
  const { data: shops, isFetching, isError, refetch } = query;

  const handleSearch = (nextKeyword: string) => {
    const trimmedNextKeyword = nextKeyword.trim();

    // 같은 검색어를 다시 제출하면 검색어 상태가 그대로여서 쿼리가 다시 실행되지 않으므로 직접 재요청한다
    if (trimmedNextKeyword.length > 0 && trimmedNextKeyword === keyword.trim()) {
      refetch();
      return;
    }

    setKeyword(nextKeyword);
  };

  return (
    <>
      <PlaceSearchInput onSearch={handleSearch} />
      <PlaceSearchResultList
        places={shops ?? []}
        isLoading={isFetching || isLibraryLoading}
        isError={isError || isLibraryError}
        hasKeyword={keyword.trim().length > 0}
        getThumbnailSrc={(shop) => shop.photoUrl}
        onSelect={onSelectShop}
      />
    </>
  );
}
