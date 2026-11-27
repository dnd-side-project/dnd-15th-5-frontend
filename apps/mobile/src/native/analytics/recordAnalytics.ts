import {
  ANALYTICS_EVENTS,
  createRecordAnalyticsSession,
  createRecordSessionId,
  isRecordAnalyticsCommand,
} from '@chapchap/shared/analytics';
import { AppState, Platform } from 'react-native';

import { trackNativeAnalyticsEvent } from '@/shared/lib/analytics';

import type { RecordAnalyticsCommand, RecordAnalyticsOperation } from '@chapchap/shared/analytics';

const session = createRecordAnalyticsSession(
  (event) =>
    trackNativeAnalyticsEvent(
      ...((event.properties === undefined
        ? [event.eventName]
        : [event.eventName, event.properties]) as Parameters<typeof trackNativeAnalyticsEvent>)
    ),
  () => performance.now()
);
export const getNativeRecordSessionId = () => session.getSessionId();
export const handleNativeRecordAnalytics = (command: RecordAnalyticsCommand) => {
  if (Platform.OS !== 'ios' || !isRecordAnalyticsCommand(command)) return;
  session.handle(command);
};
export const nativeRecordAnalytics = (
  command: RecordAnalyticsOperation,
  sessionId = session.getSessionId()
) => {
  if (sessionId) handleNativeRecordAnalytics({ ...command, sessionId } as RecordAnalyticsCommand);
};
export const startNativeReceiptAnalytics = () => {
  if (session.getSessionId()) return;
  handleNativeRecordAnalytics({ operation: 'start', sessionId: createRecordSessionId() });
  nativeRecordAnalytics({ operation: 'method', method: 'receipt' });
};
let hasOpened = false;
export const observeNativeRecordActivity = () => {
  if (!hasOpened && Platform.OS === 'ios') {
    hasOpened = true;
    trackNativeAnalyticsEvent(ANALYTICS_EVENTS.appOpened);
  }
  let wasBackground = AppState.currentState === 'background';
  session.setActive(AppState.currentState === 'active');
  const subscription = AppState.addEventListener('change', (state) => {
    session.setActive(state === 'active');
    if (state === 'background') wasBackground = true;
    if (Platform.OS === 'ios' && wasBackground && state === 'active') {
      trackNativeAnalyticsEvent(ANALYTICS_EVENTS.appOpened);
      wasBackground = false;
    }
  });
  return () => subscription.remove();
};
