const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    files: ['scripts/**/*.js', 'plugins/**/*.js', 'eslint.config.js', 'babel.config.js', 'jest.config.js'],
    languageOptions: {
      globals: {
        __dirname: 'readonly',
        require: 'readonly',
        module: 'readonly',
        exports: 'readonly',
        process: 'readonly',
        console: 'readonly',
      },
    },
  },
  {
    ignores: [
      'dist/**',
      'ios/**',
      'android/**',
      'coverage/**',
      '.expo/**',
      'targets/**',
      'modules/**/ios/**',
      'node_modules/**',
    ],
  },
]);
