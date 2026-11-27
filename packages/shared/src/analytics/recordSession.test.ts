import { isPastAnalyticsRecord } from './calendar';
import { isAnalyticsCommand, isNativeAnalyticsEvent } from './guards';
import { getAnalyticsErrorType } from './recordError';
import { createRecordAnalyticsSession } from './recordSession';

const id = 'a6ef01b2-c347-401a-9dbc-25d68dc77042';
const otherId = 'b6ef01b2-c347-401a-9dbc-25d68dc77042';

describe('기록 Analytics 세션', () => {
  it('촬영·검색·처리 시간을 포함하고 백그라운드만 제외하며 저장 재시도에 같은 ID를 쓴다', () => {
    let now = 0;
    const emit = jest.fn();
    const session = createRecordAnalyticsSession(emit, () => now);
    session.handle({ operation: 'start', sessionId: id });
    session.handle({ operation: 'start', sessionId: id });
    session.handle({ operation: 'method', sessionId: id, method: 'manual' });
    session.handle({ operation: 'step', sessionId: id, step: 'camera' });
    now = 2000;
    session.setActive(false);
    now = 12000;
    session.setActive(true);
    session.handle({ operation: 'step', sessionId: id, step: 'processing' });
    now = 15000;
    session.handle({ operation: 'step', sessionId: id, step: 'place_search' });
    session.handle({ operation: 'failed', sessionId: id, errorType: 'network' });
    session.handle({ operation: 'step', sessionId: id, step: 'form' });
    now = 18000;
    session.handle({
      operation: 'completed',
      sessionId: id,
      method: 'manual',
      stickerType: 'custom',
    });
    session.handle({
      operation: 'completed',
      sessionId: id,
      method: 'manual',
      stickerType: 'custom',
    });
    expect(emit.mock.calls.filter(([event]) => event.eventName === 'record_started')).toHaveLength(
      1
    );
    expect(emit).toHaveBeenCalledWith({
      eventName: 'record_save_failed',
      properties: { record_session_id: id, error_type: 'network', duration_sec: 5 },
    });
    expect(emit).toHaveBeenCalledWith({
      eventName: 'record_completed',
      properties: {
        record_session_id: id,
        method: 'manual',
        sticker_type: 'custom',
        duration_sec: 8,
      },
    });
    expect(
      emit.mock.calls.filter(([event]) => event.eventName === 'record_completed')
    ).toHaveLength(1);
    expect(emit.mock.calls.every(([event]) => isNativeAnalyticsEvent(event))).toBe(true);
  });
  it('중복 단계·방법과 이전 세션의 비동기 응답을 제외하고 직접 취소만 집계한다', () => {
    const emit = jest.fn();
    const session = createRecordAnalyticsSession(emit, () => 0);
    session.handle({ operation: 'start', sessionId: id });
    session.handle({ operation: 'method', sessionId: id, method: 'receipt' });
    session.handle({ operation: 'method', sessionId: id, method: 'receipt' });
    session.handle({ operation: 'step', sessionId: id, step: 'method' });
    session.handle({ operation: 'abandon', sessionId: id });
    expect(
      emit.mock.calls.filter(([event]) => event.eventName === 'record_cancelled')
    ).toHaveLength(0);
    session.handle({ operation: 'start', sessionId: otherId });
    session.handle({
      operation: 'completed',
      sessionId: id,
      method: 'receipt',
      stickerType: 'none',
    });
    session.handle({ operation: 'cancelled', sessionId: otherId });
    session.handle({ operation: 'cancelled', sessionId: otherId });
    expect(
      emit.mock.calls.filter(([event]) => event.eventName === 'record_cancelled')
    ).toHaveLength(1);
    expect(
      emit.mock.calls.filter(([event]) => event.eventName === 'record_completed')
    ).toHaveLength(0);
  });
  it('분석 전달 실패가 기록 세션의 완료 처리를 막지 않는다', () => {
    const session = createRecordAnalyticsSession(
      () => {
        throw new Error('transport unavailable');
      },
      () => 0
    );
    session.handle({ operation: 'start', sessionId: id });
    session.handle({
      operation: 'completed',
      sessionId: id,
      method: 'manual',
      stickerType: 'basic',
    });
    expect(session.getSessionId()).toBeNull();
  });
  it('기록 명령에 자유 입력·시간·이메일을 덧붙이면 브릿지에서 거부한다', () => {
    const command = { operation: 'start', sessionId: id };
    expect(isAnalyticsCommand({ action: 'record', command })).toBe(true);
    for (const extra of [{ duration_sec: 10 }, { email: 'private' }, { memo: 'private' }]) {
      expect(isAnalyticsCommand({ action: 'record', command: { ...command, ...extra } })).toBe(
        false
      );
    }
    expect(
      isNativeAnalyticsEvent({ eventName: 'taste_card_viewed', properties: { taste_type: 'RHDP' } })
    ).toBe(true);
    expect(
      isNativeAnalyticsEvent({
        eventName: 'taste_card_viewed',
        properties: { taste_type: '자유 입력' },
      })
    ).toBe(false);
  });
});

it('한국 시간의 이전 소비 날짜만 과거 기록으로 판단한다', () => {
  const now = new Date('2026-11-27T15:10:00Z'); // 한국 시간 11월 28일
  expect(isPastAnalyticsRecord('2026-11-27', now)).toBe(true);
  expect(isPastAnalyticsRecord('2026-11-28', now)).toBe(false);
  expect(isPastAnalyticsRecord('2026-11-29', now)).toBe(false);
  expect(isPastAnalyticsRecord('2026-02-30', now)).toBe(false);
  expect(isPastAnalyticsRecord(undefined, now)).toBe(false);
});
it('오류는 코드로만 분류하고 원문을 반환하지 않는다', () => {
  expect(getAnalyticsErrorType({ code: 'ERR_NETWORK', message: 'private' })).toBe('network');
  expect(getAnalyticsErrorType({ code: 'ECONNABORTED' })).toBe('timeout');
  expect(getAnalyticsErrorType({ response: { status: 401, data: 'private' } })).toBe(
    'unauthorized'
  );
  expect(getAnalyticsErrorType({ response: { status: 500 } })).toBe('server');
  expect(getAnalyticsErrorType(new Error('private'), 'upload')).toBe('upload');
});
