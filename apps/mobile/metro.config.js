// https://docs.expo.dev/guides/monorepos/
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// npm links workspace packages with Windows junctions that keep the drive-letter
// case of the shell that ran `npm install` (c:\ or C:\). Metro's file map is
// case-sensitive, so it can miss a package behind such a link. Resolve the
// workspace packages from their own folders instead of through node_modules.
const WORKSPACE_PACKAGES = {
  '@booksbury/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
  '@booksbury/shared/csv': path.resolve(__dirname, '../../packages/shared/src/cardCsv.ts'),
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const filePath = WORKSPACE_PACKAGES[moduleName];
  if (filePath) return { type: 'sourceFile', filePath };
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
