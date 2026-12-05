import {
  ANALYTICS_CAMPAIGNS,
  createAnalyticsCampaignQuery,
  createCampaignAppStoreUrl,
} from '../packages/shared/src/analytics/campaign/campaignRules.ts';

const [code, providerToken] = process.argv.slice(2);
if (!code || !Object.hasOwn(ANALYTICS_CAMPAIGNS, code)) {
  process.stderr.write(
    `사용법: pnpm analytics:links <${Object.keys(ANALYTICS_CAMPAIGNS).join('|')}> [App Store provider token]\n`
  );
  process.exitCode = 1;
} else {
  try {
    const links = {
      web: `https://chapchap.kr/?${createAnalyticsCampaignQuery(code)}`,
      installed_ios: `chapchap://campaign?${createAnalyticsCampaignQuery(code)}`,
      ...(providerToken ? { app_store: createCampaignAppStoreUrl(code, providerToken) } : {}),
    };
    process.stdout.write(`${JSON.stringify(links, null, 2)}\n`);
  } catch {
    process.stderr.write('캠페인 코드 또는 App Store provider token을 확인해주세요.\n');
    process.exitCode = 1;
  }
}
