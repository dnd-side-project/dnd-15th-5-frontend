import { create } from 'zustand';

type BottomTabBarState = {
  focusLockCount: number;
  acquireFocusLock: () => () => void;
};

/** 하단 탭바를 덮는 UI가 있는 동안 탭바의 상호작용을 제한합니다. */
export const useBottomTabBarStore = create<BottomTabBarState>((set) => ({
  focusLockCount: 0,
  acquireFocusLock: () => {
    set((state) => ({ focusLockCount: state.focusLockCount + 1 }));
    return () => set((state) => ({ focusLockCount: state.focusLockCount - 1 }));
  },
}));
