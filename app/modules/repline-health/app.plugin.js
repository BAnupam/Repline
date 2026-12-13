// Health Connect manifest entries for Repline (write-only: exercise sessions and nutrition).
// - permissions, and a <queries> entry so the app can see the Health Connect provider (Android 13)
// - the permissions-rationale intent on MainActivity (Android 13) and the
//   VIEW_PERMISSION_USAGE activity-alias (Android 14+), both required by Health Connect
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

const PERMISSIONS = ['android.permission.health.WRITE_EXERCISE', 'android.permission.health.WRITE_NUTRITION'];

module.exports = function withReplineHealth(config) {
  config = AndroidConfig.Permissions.withPermissions(config, PERMISSIONS);
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;

    manifest.queries = manifest.queries ?? [];
    const hasQuery = manifest.queries.some((q) => (q.package ?? []).some((p) => p.$['android:name'] === 'com.google.android.apps.healthdata'));
    if (!hasQuery) manifest.queries.push({ package: [{ $: { 'android:name': 'com.google.android.apps.healthdata' } }] });

    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    main['intent-filter'] = main['intent-filter'] ?? [];
    const hasRationale = main['intent-filter'].some((f) => (f.action ?? []).some((a) => a.$['android:name'] === 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE'));
    if (!hasRationale) main['intent-filter'].push({ action: [{ $: { 'android:name': 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE' } }] });

    app['activity-alias'] = app['activity-alias'] ?? [];
    if (!app['activity-alias'].some((a) => a.$['android:name'] === 'ViewPermissionUsageActivity')) {
      app['activity-alias'].push({
        $: {
          'android:name': 'ViewPermissionUsageActivity',
          'android:exported': 'true',
          'android:targetActivity': '.MainActivity',
          'android:permission': 'android.permission.START_VIEW_PERMISSION_USAGE',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.intent.action.VIEW_PERMISSION_USAGE' } }],
            category: [{ $: { 'android:name': 'android.intent.category.HEALTH_PERMISSIONS' } }],
          },
        ],
      });
    }
    return cfg;
  });
};
