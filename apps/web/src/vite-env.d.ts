/// <reference types="vite/client" />
/// <reference types="vite-plugin-svgr/client" />

interface ImportMetaEnv {
  readonly VITE_API_PROXY_TARGET: string;
  readonly VITE_GOOGLE_MAPS_API_KEY: string;
  readonly VITE_GOOGLE_MAPS_MAP_ID: string;
  readonly VITE_KAKAO_JAVASCRIPT_KEY: string;
  readonly VITE_ANALYTICS_ENABLED: string;
  readonly VITE_GA_MEASUREMENT_ID: string;
  readonly VITE_MIXPANEL_PROJECT_TOKEN: string;
  readonly VITE_MIXPANEL_REPLAY_ENABLED?: string;
  readonly VITE_MIXPANEL_SESSION_REPLAY_PERCENT: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
