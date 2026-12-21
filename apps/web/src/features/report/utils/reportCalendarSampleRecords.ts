import type { ReportDailyRecord } from '@/features/report/types';
import { croissant, gift, meditation, rice } from '@/shared/assets/images/ios-stickers';

const SAMPLE_SHOPS = {
  bakery: { image: croissant, shopName: '동네 베이커리', category: '카페', visitLabel: '첫방문' },
  cafe: { image: gift, shopName: '한정선 서울역점', category: '카페', visitLabel: '첫방문' },
  kimchiStew: {
    image: rice,
    shopName: '윤이네김치찌개',
    category: '음식점',
    visitLabel: '3회째 방문',
  },
  yoga: { image: meditation, shopName: '요가 스튜디오', category: '운동', visitLabel: '첫방문' },
} satisfies Record<string, ReportDailyRecord>;

type SampleShopKey = keyof typeof SAMPLE_SHOPS;

/** 시안 예시로 보여줄 날짜별 방문 가게 목록입니다. 첫 번째 가게의 스티커가 달력에 표시됩니다. */
const SAMPLE_RECORDS: Record<number, readonly SampleShopKey[]> = {
  1: ['bakery'],
  4: ['kimchiStew'],
  5: ['cafe', 'kimchiStew'],
  7: ['yoga'],
  8: ['bakery'],
  11: ['kimchiStew'],
  12: ['cafe', 'kimchiStew'],
  14: ['yoga'],
  15: ['bakery'],
  18: ['kimchiStew'],
  19: ['cafe'],
};

const getSampleShopKeys = (date: Date, sampleMonth: Date) => {
  if (
    date.getFullYear() !== sampleMonth.getFullYear() ||
    date.getMonth() !== sampleMonth.getMonth()
  ) {
    return [];
  }
  return SAMPLE_RECORDS[date.getDate()] ?? [];
};

/** 달력 칸에 표시할 대표 스티커와 기록 개수를 반환합니다. 기록이 없으면 `undefined`입니다. */
export function getSampleRecord(date: Date, sampleMonth: Date) {
  const [firstKey, ...restKeys] = getSampleShopKeys(date, sampleMonth);
  if (!firstKey) return undefined;
  return { image: SAMPLE_SHOPS[firstKey].image, count: restKeys.length + 1 };
}

/** 선택한 날짜에 방문한 가게 목록을 반환합니다. */
export function getSampleDailyRecords(date: Date, sampleMonth: Date): ReportDailyRecord[] {
  return getSampleShopKeys(date, sampleMonth).map((key) => SAMPLE_SHOPS[key]);
}
