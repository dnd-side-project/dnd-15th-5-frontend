const KOREAN_DATE_FORMATTER = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' });

/** 로컬 날짜를 화면에 표시하는 'YYYY년 M월 D일' 형식으로 변환합니다. */
export const formatDateLabel = (date: Date) => KOREAN_DATE_FORMATTER.format(date);
