import { createRecordAnalyticsSession, createRecordSessionId } from '@chapchap/shared/analytics';

import { trackEvent } from '@/shared/lib/analytics';
import { isAnalyticsCollectionEnabled } from '@/shared/lib/analytics/core/collectionPolicy';
import { notifyNative, isNativeApp } from '@/shared/lib/bridge';

import type { RecordAnalyticsCommand, RecordAnalyticsOperation } from '@chapchap/shared/analytics';

const session = createRecordAnalyticsSession(
  (event) =>
    trackEvent(
      ...((event.properties === undefined
        ? [event.eventName]
        : [event.eventName, event.properties]) as Parameters<typeof trackEvent>)
    ),
  () => performance.now()
);
let currentId: string | null = null;
const send = (command: RecordAnalyticsCommand) => {
  if (isNativeApp()) {
    if (isAnalyticsCollectionEnabled())
      notifyNative('analyticsCommand', { action: 'record', command });
  } else session.handle(command);
};
/** 새 기록 시도를 시작한다. 촬영·검색에서 돌아올 때는 같은 ID를 유지하고 재시작하지 않는다. */
export const startRecordAnalytics = (sessionId = createRecordSessionId()) => {
  currentId = sessionId;
  send({ sessionId, operation: 'start' });
  return sessionId;
};
/** 진행 중인 시도의 ID를 반환하며, 저장·취소·이탈 후에는 null이다. */
export const getRecordAnalyticsSessionId = () => currentId;
/**
 * 일반 웹은 로컬 세션을 처리하고 앱은 단일 네이티브 타이머에 명령만 보낸다.
 * 비동기 저장의 sessionId를 명시하면 이전 시도의 완료가 새 시도를 종료하지 않는다.
 */
export const recordAnalytics = (command: RecordAnalyticsOperation, sessionId = currentId) => {
  if (!sessionId) return;
  send({ ...command, sessionId } as RecordAnalyticsCommand);
  if (['completed', 'cancelled', 'abandon'].includes(command.operation) && currentId === sessionId)
    currentId = null;
};
/** 일반 웹의 활성 시간을 일시 정지·재개한다. 앱의 활성 시간은 네이티브 AppState가 관리한다. */
export const setRecordAnalyticsActive = (active: boolean) => session.setActive(active);
