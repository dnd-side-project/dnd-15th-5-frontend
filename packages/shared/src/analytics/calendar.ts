/** 소비 날짜는 한국 시간의 오늘보다 이전 날짜일 때만 과거 기록이다. 원본 날짜는 전송하지 않는다. */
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
