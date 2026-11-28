import { isRecordAnalyticsCommand } from '../contracts/guards';

import type {
  AnalyticsRecordMethod,
  AnalyticsRecordStep,
  NativeAnalyticsEvent,
  RecordAnalyticsCommand,
} from '../contracts/types';

/** 분석 상관관계용 UUID이며 인증·보안 용도로 사용하지 않는다. */
export const createRecordSessionId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const value = Math.floor(Math.random() * 16);
    return (character === 'x' ? value : (value & 3) | 8).toString(16);
  });

/** 웹은 문서 활성 시간, 앱은 AppState 활성 시간을 단일 타이머로 계산한다. */
export const createRecordAnalyticsSession = (
  sendEvent: (event: NativeAnalyticsEvent) => void,
  now = Date.now
) => {
  const emit = (event: NativeAnalyticsEvent) => {
    try {
      sendEvent(event);
    } catch {
      /* NOTE: 분석 전송 실패가 저장·종료 흐름을 중단하지 않는다. */
    }
  };
  let session: {
    id: string;
    elapsed: number;
    since: number | null;
    step: AnalyticsRecordStep;
    method?: AnalyticsRecordMethod;
  } | null = null;
  let active = true;
  const setActive = (next: boolean) => {
    if (active === next) return;
    const time = now();
    if (session && session.since !== null) {
      session.elapsed += Math.max(0, time - session.since);
      session.since = null;
    }
    active = next;
    if (session && active) session.since = time;
  };
  const duration = () =>
    session
      ? Math.max(0, session.elapsed + (session.since === null ? 0 : now() - session.since)) / 1000
      : 0;
  const handle = (command: RecordAnalyticsCommand) => {
    if (!isRecordAnalyticsCommand(command)) return;
    if (command.operation === 'start') {
      if (session?.id === command.sessionId) return;
      session = { id: command.sessionId, elapsed: 0, since: active ? now() : null, step: 'method' };
      emit({ eventName: 'record_started', properties: { record_session_id: session.id } });
      emit({
        eventName: 'record_step_viewed',
        properties: { record_session_id: session.id, step: 'method' },
      });
      return;
    }
    if (!session || session.id !== command.sessionId) return;
    const common = { record_session_id: session.id };
    switch (command.operation) {
      case 'step':
        if (session.step === command.step) return;
        session.step = command.step;
        emit({ eventName: 'record_step_viewed', properties: { ...common, step: command.step } });
        break;
      case 'method':
        if (session.method === command.method) return;
        session.method = command.method;
        emit({
          eventName: 'record_method_selected',
          properties: { ...common, method: command.method },
        });
        break;
      case 'sticker':
        emit({
          eventName: 'sticker_selected',
          properties: { ...common, sticker_type: command.stickerType },
        });
        break;
      case 'failed':
        emit({
          eventName: 'record_save_failed',
          properties: { ...common, error_type: command.errorType, duration_sec: duration() },
        });
        break;
      case 'completed': {
        const properties = {
          ...common,
          method: command.method,
          sticker_type: command.stickerType,
          duration_sec: duration(),
        };
        session = null;
        emit({ eventName: 'record_completed', properties });
        break;
      }
      case 'cancelled': {
        const properties = { ...common, step: session.step, duration_sec: duration() };
        session = null;
        emit({ eventName: 'record_cancelled', properties });
        break;
      }
      case 'abandon':
        session = null;
    }
  };
  return { handle, setActive, getSessionId: () => session?.id ?? null };
};
