// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // The Chrome extension is a separate web project with its own tsconfig.
    ignores: ['dist/*', 'chrome-extension/**'],
  },
]);
