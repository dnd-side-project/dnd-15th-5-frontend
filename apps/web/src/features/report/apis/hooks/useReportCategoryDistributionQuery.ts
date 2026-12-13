import { useGetCategoryDistribution } from '@/features/report/apis/queries';

export const useReportCategoryDistributionQuery = () =>
  useGetCategoryDistribution({
    query: {
      select: ({ data }) =>
        (data?.categories ?? []).map(({ category, percentage, count }) => ({
          name: category || '기타',
          percentage: percentage ?? 0,
          count: count ?? 0,
        })),
    },
  });
