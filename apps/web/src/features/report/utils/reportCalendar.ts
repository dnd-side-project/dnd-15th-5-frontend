import type { ReportCalendarResponse } from '@/features/report/apis/dto';
import type { ReportCalendarRecord } from '@/features/report/types';
import { getStickerImage } from '@/shared/assets/images/stickers';

/** 캘린더의 요청과 날짜별 조회에 사용하는 로컬 날짜입니다. */
export const formatCalendarDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** 이미지가 없는 기록도 포함해 날짜별 소비 기록을 구성합니다. */
export const mapReportCalendar = (response: ReportCalendarResponse | undefined) => {
  const days = new Map<string, ReportCalendarRecord[]>();
  response?.days?.forEach(({ date, records }) => {
    if (!date) return;
    const existingRecords = days.get(date) ?? [];
    days.set(date, [
      ...existingRecords,
      ...(records ?? []).map((record, index) => ({
        id: record.consumptionId?.toString() ?? `${date}-${existingRecords.length + index}`,
        image: getStickerImage({
          itemName: record.stickerName,
          imageId: record.imageId,
          imageUrl: record.imageUrl,
        }),
        shopName: record.placeName || '장소 정보 없음',
        category: record.category || '기타',
        time: record.time?.slice(0, 5),
        visitLabel: record.visitOrdinal
          ? record.visitOrdinal === 1
            ? '첫방문'
            : `${record.visitOrdinal}회째 방문`
          : undefined,
      })),
    ]);
  });
  return days;
};
