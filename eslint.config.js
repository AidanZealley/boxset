import { resolve } from 'node:path'
import { includeIgnoreFile } from '@eslint/compat'
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default defineConfig([
  includeIgnoreFile(resolve(import.meta.dirname, '.gitignore')),
  // Copied in by the shadcn CLI and updated through it.
  globalIgnores(['src/web/components/ui']),
  {
    files: ['**/*.{ts,tsx,js}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      curly: ['error', 'all'],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { ignoreRestSiblings: true, argsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['src/web/**/*.{ts,tsx}', 'src/panels/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
  },
  // The server runs the core and the panel definitions, so they stay
  // React-free; views are the TV page's alone.
  {
    files: [
      'src/core/**/*.ts',
      'src/server/**/*.ts',
      'src/sources/**/*.ts',
      'src/panels/**/panel.ts',
      'src/panels/index.ts',
    ],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-*',
                'react/*',
                '*.tsx',
                '@/*',
                '**/web/**',
                '**/views',
              ],
              message:
                'Keep the core, server and panel definitions React-free.',
              allowTypeImports: false,
            },
          ],
        },
      ],
    },
  },
])
