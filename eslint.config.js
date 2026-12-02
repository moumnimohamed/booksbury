// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // src/components/ui is gluestack-ui source, copied as is so it can be
    // updated by re-adding components. It follows gluestack's own style.
    ignores: ['dist/*', 'src/components/ui/**'],
  },
]);
