import eslint from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import parser from '@typescript-eslint/parser';

const browserGlobals = {
  window: 'readonly', document: 'readonly', setInterval: 'readonly', HTMLImageElement: 'readonly',
  HTMLElement: 'readonly', HTMLCanvasElement: 'readonly', PointerEvent: 'readonly', Image: 'readonly', clearInterval: 'readonly', setInterval: 'readonly', HTMLInputElement: 'readonly', HTMLSelectElement: 'readonly', __dirname: 'readonly'
};

export default [
  { ignores: ['renderer/global.d.ts', 'dist/**', 'release/**', 'node_modules/**'] },
  eslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'renderer/**/*.ts'],
    languageOptions: { parser, parserOptions: { ecmaVersion: 2022, sourceType: 'module' }, globals: browserGlobals },
    plugins: { '@typescript-eslint': tseslint },
    rules: { 'no-unused-vars': 'off', '@typescript-eslint/no-explicit-any': 'error' }
  }
];




