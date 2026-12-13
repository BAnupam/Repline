const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('sql');

// @anthropic-ai/sdk's ESM build (.mjs) has circular re-exports that Metro's module transform
// evaluates eagerly ("Cannot read property 'BetaToolRunner' of undefined"). Its CommonJS build
// uses lazy getters, so resolve that package with the "require" condition (plan.md B7).
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const ctx = moduleName === '@anthropic-ai/sdk' || moduleName.startsWith('@anthropic-ai/sdk/')
    ? { ...context, unstable_conditionNames: ['require', 'react-native'] }
    : context;
  return (defaultResolve ?? ctx.resolveRequest)(ctx, moduleName, platform);
};

module.exports = config;
