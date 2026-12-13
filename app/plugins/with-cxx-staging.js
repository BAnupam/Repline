// Windows path limit (plan.md B1): React Native's CMake builds nest long codegen paths under
// android/app/.cxx and go past 260 characters. When REPLINE_CXX_STAGING names a short folder
// (for example D:/c), the app's CMake build uses it instead. Unset: no change.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// repline: cxx staging';

module.exports = function withCxxStaging(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents += `
${MARKER}
if (System.getenv("REPLINE_CXX_STAGING")) {
    android { externalNativeBuild { cmake { buildStagingDirectory = file(System.getenv("REPLINE_CXX_STAGING")) } } }
}
`;
    }
    return cfg;
  });
};
