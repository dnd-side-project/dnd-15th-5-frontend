import { NATIVE_ANALYTICS_VISIBILITY_EVENT } from '@chapchap/shared/analytics';

/** 네이티브 화면 아래에 가려진 메인 WebView의 화면 수집을 잠시 멈춘다. */
export const createAnalyticsVisibilityScript = (trustedOrigin: string, visible: boolean) =>
  `if (window.location.origin === ${JSON.stringify(trustedOrigin)}) { window.dispatchEvent(new CustomEvent(${JSON.stringify(NATIVE_ANALYTICS_VISIBILITY_EVENT)}, { detail: ${JSON.stringify(visible)} })); } true;`;
