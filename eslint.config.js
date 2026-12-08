// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    /**
     * Generated web bundles and their captures, not source. Every one of these
     * is a directory some script writes and `.gitignore` drops; keep the two
     * lists in step, or `npm run verify` starts linting a 3 MB Metro bundle and
     * reports thousands of failures in code nobody wrote. `.preview-web` is
     * exactly how that happened.
     */
    ignores: [
      'dist/*',
      'node_modules/*',
      '.expo/*',
      'coverage/*',
      '.audit-*/**',
      '.preview-web/**',
      '.preview-shots/**',
      // A separate Next.js project with its own ESLint config, dependencies and CI job.
      'soweto-towers/**',
    ],
  },
  {
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    // Build and audit scripts are CLI tools — their whole job is to print. So
    // are the static sites' render, prerender and live-check scripts.
    files: [
      'scripts/**/*.mjs',
      'scripts/**/*.js',
      'bulls-one/presentation/src/render.js',
      'bulls-one/src/prerender.js',
      'bulls-one/tests/**/*.js',
    ],
    rules: {
      'no-console': 'off',
    },
  },
  {
    /**
     * Bulls One's browser script is shipped. Both built files hold it word for
     * word, were tested on devices (bulls-one/TESTING.md), and cannot be rebuilt
     * here: the build reads the client's briefing document, which is not in this
     * repository. So its style findings are not acted on — statements written as
     * ternaries, and one `order` list that is assigned and never read — because
     * changing the source alone would leave it out of step with what shipped.
     * Everything else in the file is still reported.
     */
    files: ['bulls-one/src/app.js'],
    rules: {
      // eslint-config-expo's own options for these two rules, plus the two allowances.
      'no-unused-expressions': [
        'warn',
        { allowShortCircuit: true, allowTernary: true, enforceForJSX: true },
      ],
      'no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'none',
          ignoreRestSiblings: true,
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
          varsIgnorePattern: '^order$',
        },
      ],
    },
  },
  {
    // Jest globals for the setup file and test suites.
    files: ['jest.setup.js', '__tests__/**/*.{ts,tsx,js,jsx}'],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        it: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        require: 'readonly',
      },
    },
  },
]);
