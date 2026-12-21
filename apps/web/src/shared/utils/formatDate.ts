const KOREAN_DATE_FORMATTER = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' });
const KOREAN_DATE_WEEKDAY_FORMATTER = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full' });

/** 로컬 날짜를 화면에 표시하는 'YYYY년 M월 D일' 형식으로 변환합니다. */
export const formatDateLabel = (date: Date) => KOREAN_DATE_FORMATTER.format(date);

/** 로컬 날짜를 요일까지 포함한 'YYYY년 M월 D일 X요일' 형식으로 변환합니다. */
export const formatDateWithWeekdayLabel = (date: Date) =>
  KOREAN_DATE_WEEKDAY_FORMATTER.format(date);

/** 로컬 날짜를 'YYYY.MM.DD' 형식으로 변환합니다. */
export const formatDottedDate = (date: Date) =>
  `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
