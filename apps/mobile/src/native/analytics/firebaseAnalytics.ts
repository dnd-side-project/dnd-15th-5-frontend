import {
  isAnalyticsCommand,
  toGoogleAnalyticsEvent,
  toGoogleAnalyticsUserProperties,
} from '@chapchap/shared/analytics';

import { isFirebaseAnalyticsEnabled } from './environment';

import type { AnalyticsCommand, NativeAnalyticsEvent } from '@chapchap/shared/analytics';

type FirebaseSdk = typeof import('@react-native-firebase/analytics');
type FirebaseContext = { sdk: FirebaseSdk; analytics: ReturnType<FirebaseSdk['getAnalytics']> };
const EMPTY_USER_PROPERTIES = { signup_date: null, total_record_count: null, has_report: null };

let initialization: Promise<FirebaseContext | null> | undefined;
let operations = Promise.resolve();

/** 설정이 없는 개발 앱에서는 SDK를 읽지 않고 네이티브 모듈 오류도 격리한다. */
export const initializeFirebaseAnalytics = (): Promise<FirebaseContext | null> => {
  if (!isFirebaseAnalyticsEnabled()) return Promise.resolve(null);
  initialization ??= (async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- 설정이 없는 앱에서는 네이티브 모듈을 평가하지 않는다.
      const app: typeof import('@react-native-firebase/app') = require('@react-native-firebase/app');
      if (app.getApps().length === 0) return null;
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- Firebase 기본 앱이 준비된 뒤에만 SDK를 읽는다.
      const sdk: FirebaseSdk = require('@react-native-firebase/analytics');
      const analytics = sdk.getAnalytics();
      await sdk.setAnalyticsCollectionEnabled(analytics, false);
      await sdk.setUserId(analytics, null);
      await sdk.setUserProperties(analytics, EMPTY_USER_PROPERTIES);
      await sdk.setAnalyticsCollectionEnabled(analytics, true);
      return { sdk, analytics };
    } catch {
      return null;
    }
  })();
  return initialization;
};

/** SDK 호출을 직렬화해 로그인·로그아웃·이벤트의 순서를 유지한다. */
export const handleAnalyticsCommand = (command: AnalyticsCommand): Promise<void> => {
  if (!isFirebaseAnalyticsEnabled() || !isAnalyticsCommand(command)) return Promise.resolve();
  operations = operations
    .then(async () => {
      const context = await initializeFirebaseAnalytics();
      if (!context) return;
      const { sdk, analytics } = context;
      switch (command.action) {
        case 'campaign':
          await analytics.logEvent('campaign_details', command.campaign);
          break;
        case 'track': {
          const event = toGoogleAnalyticsEvent(command.event);
          if (!event) break;
          // NOTE: 모듈형 logEvent는 void를 반환하므로 실패 격리와 순서 보장을 위해 인스턴스의 Promise를 기다린다.
          await analytics.logEvent(event.name, event.parameters);
          break;
        }
        case 'identify':
          try {
            await sdk.setUserId(analytics, String(command.userId));
          } catch {
            initialization = Promise.resolve(null);
            await sdk.setAnalyticsCollectionEnabled(analytics, false);
          }
          break;
        case 'reset':
          try {
            await sdk.setUserId(analytics, null);
            await sdk.setUserProperties(analytics, EMPTY_USER_PROPERTIES);
          } catch {
            initialization = Promise.resolve(null);
            await sdk.setAnalyticsCollectionEnabled(analytics, false);
          }
          break;
        case 'setUserProperties':
          await sdk.setUserProperties(
            analytics,
            toGoogleAnalyticsUserProperties(command.properties)
          );
          break;
      }
    })
    .catch(() => {});
  return operations;
};

export const trackFirebaseEvent = (event: NativeAnalyticsEvent) =>
  handleAnalyticsCommand({ action: 'track', event });

export const resetFirebaseAnalyticsForTest = () => {
  initialization = undefined;
  operations = Promise.resolve();
};
