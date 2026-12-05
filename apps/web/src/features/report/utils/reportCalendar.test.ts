import { croissant } from '@/shared/assets/images/ios-stickers';

import { formatCalendarDate, mapReportCalendar } from './reportCalendar';

describe('mapReportCalendar', () => {
  it('사진과 스티커를 표시하고 이미지 없는 기록도 보존한다', () => {
    const days = mapReportCalendar({
      days: [
        {
          date: '2026-08-31',
          records: [
            {
              consumptionId: 1,
              placeName: '사진 가게',
              imageUrl: 'https://example.com/photo.png',
              stickerName: '크루아상',
              time: '14:30:00',
              visitOrdinal: 3,
            },
            {
              consumptionId: 2,
              placeName: '스티커 가게',
              stickerName: '크루아상',
              visitOrdinal: 1,
            },
            { consumptionId: 3, placeName: '이미지 없는 가게' },
          ],
        },
      ],
    });
    const records = days.get('2026-08-31')!;
    expect(records).toHaveLength(3);
    expect(records[0]).toMatchObject({
      id: '1',
      image: 'https://example.com/photo.png',
      time: '14:30',
      visitLabel: '3회째 방문',
    });
    expect(records[1]).toMatchObject({ image: croissant, visitLabel: '첫방문' });
    expect(records[2]).toMatchObject({
      id: '3',
      category: '기타',
      image: undefined,
      visitLabel: undefined,
    });
  });

  it('같은 주에 포함된 인접 월의 기록을 유지한다', () => {
    const days = mapReportCalendar({
      days: [
        { date: '2026-08-31', records: [{ consumptionId: 1 }] },
        { date: '2026-09-01', records: [{ consumptionId: 2 }] },
      ],
    });
    expect([...days.keys()]).toEqual(['2026-08-31', '2026-09-01']);
  });

  it('응답이 없으면 빈 목록을 반환한다', () => {
    expect(mapReportCalendar(undefined).size).toBe(0);
  });
});

it('캘린더 요청 날짜를 로컬 날짜 기준으로 만든다', () => {
  expect(formatCalendarDate(new Date(2026, 0, 2))).toBe('2026-01-02');
});
