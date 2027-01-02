import { useEffect } from 'react';

import { useBottomTabBarStore } from '@/shared/stores/bottomTabBarStore';

/** 하단 탭을 덮는 컴포넌트에서 호출합니다. 마운트 시 잠금을 등록하고 언마운트 시 해제합니다. */
export const useBottomTabBarFocusLock = () => {
  useEffect(() => useBottomTabBarStore.getState().acquireFocusLock(), []);
};
