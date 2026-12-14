const { withAndroidManifest, withInfoPlist } = require('expo/config-plugins');

/** SDK 자동 시작 전에 비운영 빌드의 수집을 네이티브 설정에서도 차단한다. */
module.exports = function withAnalyticsCollection(config, { enabled = false } = {}) {
  config = withInfoPlist(config, (project) => {
    project.modResults.FIREBASE_ANALYTICS_COLLECTION_DEACTIVATED = !enabled;
    project.modResults.FIREBASE_ANALYTICS_COLLECTION_ENABLED = false;
    project.modResults.FirebaseAutomaticScreenReportingEnabled = false;
    return project;
  });
  return withAndroidManifest(config, (project) => {
    const application = project.modResults.manifest.application?.[0];
    if (!application) return project;
    const metadata = application['meta-data'] ?? [];
    for (const [name, value] of Object.entries({
      firebase_analytics_collection_deactivated: true,
      firebase_analytics_collection_enabled: false,
      google_analytics_automatic_screen_reporting_enabled: false,
    })) {
      const existing = metadata.find((item) => item.$?.['android:name'] === name);
      if (existing) existing.$['android:value'] = String(value);
      else metadata.push({ $: { 'android:name': name, 'android:value': String(value) } });
    }
    application['meta-data'] = metadata;
    return project;
  });
};
