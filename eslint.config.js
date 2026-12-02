// ESLint flat config — run with `npm run lint`
const js = require('@eslint/js');
const prettier = require('eslint-config-prettier');
const globals = require('globals');

module.exports = [
  { ignores: ['node_modules/**'] },
  js.configs.recommended,

  // Backend + seed: Node.js, CommonJS
  {
    files: ['src/**/*.js', 'seed/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },

  // Frontend: browser, ES modules
  {
    files: ['public/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: globals.browser },
  },

  // Shared rules
  {
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_|^next$|^req$' }],
      'no-console': 'off',
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
      'no-var': 'error',
    },
  },

  // Turn off rules that clash with Prettier formatting
  prettier,
];
