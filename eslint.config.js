import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default [
  {
    // Only lint the active UI app. Historical scripts and Electron code have different runtime globals
    // (CommonJS, Node/Electron APIs) and would need a separate config.
    ignores: ['dist', 'Archive/**', 'electron/**', '**/*.min.js', '**/coverage/**', '**/.vite/**'],
  },
  // Node-side config files (Vite/Tailwind/PostCSS/etc.)
  {
    files: ['**/*.config.{js,cjs,mjs}', '**/vite.config.{js,cjs,mjs}', '**/tailwind.config.{js,cjs,mjs}', '**/postcss.config.{js,cjs,mjs}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.node,
      },
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
  },
  // Test files configuration
  {
    files: ['**/*.test.{js,cjs,mjs}', '**/*.spec.{js,cjs,mjs}', '**/test-*.{js,cjs}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.node,
        ...globals.mocha,
        describe: 'readonly',
        it: 'readonly',
        before: 'readonly',
        after: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
      },
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'commonjs',
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': [
        'error',
        {
          varsIgnorePattern: '^_',
          argsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    settings: { react: { version: '18.3' } },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'no-unused-vars': [
        'error',
        {
          varsIgnorePattern: '^React$',
          argsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      // New JSX transform doesn't require React in scope.
      'react/react-in-jsx-scope': 'off',
      // We use a modern JSX runtime and (optionally) TS/types instead of PropTypes.
      'react/prop-types': 'off',
      // cmdk uses custom attributes for styling hooks; ESLint doesn't know them.
      'react/no-unknown-property': ['error', { ignore: ['cmdk-input-wrapper', 'toast-close'] }],
      'react/jsx-no-target-blank': 'off',
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
]
