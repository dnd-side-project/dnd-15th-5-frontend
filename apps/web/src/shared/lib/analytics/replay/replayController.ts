import { NATIVE_ANALYTICS_VISIBILITY_EVENT } from '@chapchap/shared/analytics';

import { getReplayPath } from './replayPolicy';

type ScrollMetrics = {
  $pathname: string;
  $captured_for_heatmap: true;
  $max_scroll_view_depth: number;
  $max_scroll_percentage: number;
  $fold_line_percentage: number;
  $scroll_height: number;
  $viewportHeight: number;
  $viewportWidth: number;
};
type ReplayAdapter = {
  start: () => void;
  stop: (metrics: ScrollMetrics | null) => void;
  setHeatmaps: (enabled: boolean) => void;
};
/** SDK 초기화 시 자동 시작하지 않고 식별된 사용자의 대상 화면만 수동으로 기록한다. */
export const createReplayController = (
  adapter: ReplayAdapter,
  enabled: boolean,
  percent: number,
  random = Math.random
) => {
  const sampled = enabled && percent > 0 && random() * 100 < Math.min(percent, 100);
  let userId: number | null = null;
  let foreground = true;
  let running = false;
  let path: string | null = null;
  let maxDepth = 0;
  const measure = () => {
    if (running) maxDepth = Math.max(maxDepth, window.scrollY + window.innerHeight);
  };
  const metrics = (): ScrollMetrics | null => {
    if (!path) return null;
    const height = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
      window.innerHeight
    );
    const viewport = window.innerHeight;
    return {
      $pathname: path,
      $captured_for_heatmap: true,
      $max_scroll_view_depth: maxDepth,
      $max_scroll_percentage:
        height <= viewport
          ? 100
          : Math.min(
              100,
              Math.round((Math.max(0, maxDepth - viewport) / (height - viewport)) * 100)
            ),
      $fold_line_percentage: Math.min(100, Math.round((viewport / height) * 100)),
      $scroll_height: height,
      $viewportHeight: viewport,
      $viewportWidth: window.innerWidth,
    };
  };
  const stop = () => {
    const wasRunning = running;
    if (wasRunning) measure();
    running = false;
    try {
      if (wasRunning) adapter.stop(metrics());
    } catch {
      /* SDK 실패가 경로 전환을 막지 않는다. */
    }
    try {
      adapter.setHeatmaps(false);
    } catch {
      /* 다음 대상 진입에서 다시 설정한다. */
    }
  };
  const update = () => {
    if (
      !sampled ||
      !userId ||
      !foreground ||
      document.visibilityState === 'hidden' ||
      !getReplayPath(window.location.href)
    ) {
      stop();
      return;
    }
    if (running) return;
    running = true;
    path = getReplayPath(window.location.href);
    maxDepth = window.scrollY + window.innerHeight;
    try {
      adapter.setHeatmaps(true);
      adapter.start();
    } catch {
      stop();
    }
  };
  const identify = (next: number | null) => {
    if (userId !== next) stop();
    userId = next;
    update();
  };
  const install = () => {
    const push = history.pushState;
    const replace = history.replaceState;
    const beforePush: History['pushState'] = function (this: History, ...args) {
      stop();
      return push.apply(this, args);
    };
    const beforeReplace: History['replaceState'] = function (this: History, ...args) {
      stop();
      return replace.apply(this, args);
    };
    history.pushState = beforePush;
    history.replaceState = beforeReplace;
    const onNativeVisibility = (event: Event) => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== 'boolean') return;
      foreground = event.detail;
      update();
    };
    window.addEventListener('popstate', stop, true);
    window.addEventListener('scroll', measure, { passive: true });
    document.addEventListener('visibilitychange', update);
    window.addEventListener(NATIVE_ANALYTICS_VISIBILITY_EVENT, onNativeVisibility);
    return () => {
      stop();
      if (history.pushState === beforePush) history.pushState = push;
      if (history.replaceState === beforeReplace) history.replaceState = replace;
      window.removeEventListener('popstate', stop, true);
      window.removeEventListener('scroll', measure);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener(NATIVE_ANALYTICS_VISIBILITY_EVENT, onNativeVisibility);
    };
  };
  return { identify, stop, update, install };
};
