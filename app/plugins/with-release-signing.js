// Release signing from a keystore kept OUTSIDE the repo (never commit keystores or passwords).
// Put these in your user-level ~/.gradle/gradle.properties (not the project's):
//   REPLINE_STORE_FILE=C:/Users/<you>/keys/repline-release.jks
//   REPLINE_STORE_PASSWORD=...
//   REPLINE_KEY_ALIAS=repline
//   REPLINE_KEY_PASSWORD=...
// Without them, release builds keep Expo's default debug signing.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// repline: release signing';

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents += `
${MARKER}
if (project.hasProperty('REPLINE_STORE_FILE')) {
    android {
        signingConfigs {
            replineRelease {
                storeFile file(REPLINE_STORE_FILE)
                storePassword REPLINE_STORE_PASSWORD
                keyAlias REPLINE_KEY_ALIAS
                keyPassword REPLINE_KEY_PASSWORD
            }
        }
        buildTypes { release { signingConfig signingConfigs.replineRelease } }
    }
}
`;
    }
    return cfg;
  });
};
