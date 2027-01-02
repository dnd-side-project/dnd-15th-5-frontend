import { useEffect } from 'react';

import { useBottomTabBarStore } from '@/shared/stores/bottomTabBarStore';

/** 시트가 마운트된 동안 하단 탭을 비활성화하고 닫거나 화면을 벗어나면 복원합니다. */
export const useBottomTabBarFocusLock = () => {
  useEffect(() => useBottomTabBarStore.getState().acquireFocusLock(), []);
};
