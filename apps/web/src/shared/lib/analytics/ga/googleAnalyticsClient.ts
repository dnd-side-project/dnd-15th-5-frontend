import {
  isAnalyticsCommand,
  toGoogleAnalyticsEvent,
  toGoogleAnalyticsUserProperties,
} from '@chapchap/shared/analytics';

import type { OrganicSearchEntry } from '@/shared/lib/analytics/campaign/organicSearchReferrer';
import { isAnalyticsCollectionEnabled } from '@/shared/lib/analytics/core/collectionPolicy';
import { isNativeApp, notifyNative } from '@/shared/lib/bridge';
import { GA_MEASUREMENT_ID } from '@/shared/lib/env';

import type { AnalyticsCampaign, AnalyticsCommand } from '@chapchap/shared/analytics';

type GoogleTag = (...args: unknown[]) => void;
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: GoogleTag };
let googleTag: GoogleTag | undefined;

const isEnabled = isAnalyticsCollectionEnabled;

/** WebView에는 웹 태그를 설치하지 않아 앱 스트림과 웹 스트림의 이중 집계를 막는다. */
export const initializeGoogleAnalytics = (
  campaign?: AnalyticsCampaign | null,
  organicSearch?: OrganicSearchEntry | null
) => {
  if (!isEnabled() || isNativeApp() || googleTag || !/^G-[A-Z0-9]+$/.test(GA_MEASUREMENT_ID ?? ''))
    return;
  try {
    const target = window as AnalyticsWindow;
    target.dataLayer ??= [];
    const tag: GoogleTag = function () {
      // eslint-disable-next-line prefer-rest-params -- Google 태그의 공식 arguments 큐 형식을 유지한다.
      target.dataLayer!.push(arguments);
    };
    target.gtag = tag;
    googleTag = tag;
    tag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    tag('js', new Date());
    tag('config', GA_MEASUREMENT_ID, {
      ...(campaign
        ? {
            campaign_source: campaign.source,
            campaign_medium: campaign.medium,
            campaign_name: campaign.campaign,
          }
        : organicSearch
          ? { campaign_source: organicSearch.source, campaign_medium: 'organic' }
          : {}),
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ignore_referrer: !organicSearch || Boolean(campaign),
      page_location: `${window.location.origin}/`,
      page_referrer: !campaign && organicSearch ? organicSearch.referrer : '',
      page_title: 'ChapChap',
    });
    const script = document.createElement('script');
    script.id = 'chapchap-google-analytics';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
    document.head.appendChild(script);
  } catch {
    googleTag = undefined;
  }
};

/** 설정이 없으면 전송하지 않고 앱에서는 기존 브릿지만 사용한다. */
export const sendGoogleAnalyticsCommand = (command: AnalyticsCommand) => {
  if (!isEnabled() || !isAnalyticsCommand(command)) return;
  if (isNativeApp()) {
    notifyNative('analyticsCommand', command);
    return;
  }
  if (!googleTag) return;
  try {
    switch (command.action) {
      case 'campaign':
        googleTag('event', 'campaign_details', command.campaign);
        break;
      case 'track': {
        const event = toGoogleAnalyticsEvent(command.event);
        if (event?.name === 'screen_view') {
          googleTag('event', 'page_view', {
            ...event.parameters,
            page_title: event.parameters?.screen_name,
          });
        } else if (event) {
          googleTag('event', event.name, event.parameters ?? {});
        }
        break;
      }
      case 'identify':
        googleTag('config', GA_MEASUREMENT_ID, {
          user_id: String(command.userId),
          send_page_view: false,
        });
        break;
      case 'reset':
        googleTag('config', GA_MEASUREMENT_ID, { user_id: null, send_page_view: false });
        googleTag('set', 'user_properties', {
          signup_date: null,
          total_record_count: null,
          has_report: null,
        });
        break;
      case 'setUserProperties':
        googleTag('set', 'user_properties', toGoogleAnalyticsUserProperties(command.properties));
        break;
    }
  } catch {
    // NOTE: 로그아웃 정리에 실패하면 이전 사용자로 추가 전송하지 않는다.
    if (command.action === 'reset') googleTag = undefined;
  }
};

export const resetGoogleAnalyticsForTest = () => {
  googleTag = undefined;
};
