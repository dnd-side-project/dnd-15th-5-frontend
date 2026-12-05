import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type MonthlyReportViewState = {
  viewedReports: Record<string, true>;
  markViewed: (userId: number, yearMonth: string) => void;
};

/** 같은 기기에서도 계정과 대상 월별 열람 상태를 분리합니다. */
export const getMonthlyReportViewKey = (userId: number, yearMonth: string) =>
  `${userId}:${yearMonth}`;

/** 열람 상태는 현재 기기에 저장하며 서버·다른 기기와 동기화하지 않습니다. */
export const useMonthlyReportViewStore = create<MonthlyReportViewState>()(
  persist(
    (set) => ({
      viewedReports: {},
      markViewed: (userId, yearMonth) =>
        set((state) => {
          const key = getMonthlyReportViewKey(userId, yearMonth);
          if (state.viewedReports[key]) return state;
          return { viewedReports: { ...state.viewedReports, [key]: true } };
        }),
    }),
    { name: 'chapchap-monthly-report-views', storage: createJSONStorage(() => localStorage) }
  )
);
