import { createRecordAnalyticsSession, createRecordSessionId } from '@chapchap/shared/analytics';

import { notifyNative, isNativeApp } from '@/shared/lib/bridge';

import { isAnalyticsCollectionEnabled } from './collectionPolicy';

import { trackEvent } from './index';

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
export const startRecordAnalytics = (sessionId = createRecordSessionId()) => {
  currentId = sessionId;
  send({ sessionId, operation: 'start' });
  return sessionId;
};
export const getRecordAnalyticsSessionId = () => currentId;
export const recordAnalytics = (command: RecordAnalyticsOperation, sessionId = currentId) => {
  if (!sessionId) return;
  send({ ...command, sessionId } as RecordAnalyticsCommand);
  if (['completed', 'cancelled', 'abandon'].includes(command.operation) && currentId === sessionId)
    currentId = null;
};
export const setRecordAnalyticsActive = (active: boolean) => session.setActive(active);
