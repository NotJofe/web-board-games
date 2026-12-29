import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const browserGlobals = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'performance',
  'Date',
];

export default tseslint.config(
  { ignores: ['dist', 'coverage'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    // Motor, reglas y bots: sin React, sin navegador y sin azar que no se pueda repetir.
    files: ['src/engine/**/*.ts', 'src/games/*/{types,rules,bot,geometry}.ts'],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { regex: '^react(-dom)?(/|$)', message: 'El motor, las reglas y los bots no usan React.' },
            {
              regex: 'engine(/index|/random)?$',
              importNames: ['newSeed'],
              message: 'Las reglas y los bots usan el azar con semilla.',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Usa el azar con semilla del motor.' },
      ],
      'no-restricted-globals': ['error', ...browserGlobals, 'globalThis', 'crypto'],
    },
  },
  {
    // Únicas excepciones: el guardado usa localStorage y newSeed() usa crypto.
    files: ['src/engine/{storage,random}.ts'],
    rules: { 'no-restricted-globals': ['error', ...browserGlobals] },
  },
);
