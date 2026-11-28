/**
 * 소비 날짜가 한국 시간의 오늘보다 이전인지 판단한다. 오늘·미래·잘못된 날짜는 제외한다.
 * purchaseDate의 YYYY-MM-DD는 소비 날짜 자체로 비교하며 UTC 시각으로 재해석하지 않는다.
 * 원본 날짜를 분석 속성에 포함하지 않고 판단 결과만 사용한다.
 */
export const isPastAnalyticsRecord = (purchaseDate: string | undefined, now = new Date()) => {
  if (!purchaseDate) return false;
  const date = purchaseDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    return false;
  const today = new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return date < today;
};
