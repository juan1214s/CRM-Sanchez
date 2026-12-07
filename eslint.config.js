// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // Cada componente se vuelve a pintar solo cuando cambian sus entradas o sus signals.
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      // Sin estilos de componente: todo va con clases de Tailwind (y la CSP no permite <style> inline).
      // Las plantillas de más de 15 líneas van en su propio .html.
      '@angular-eslint/component-max-inline-declarations': ['error', { template: 15, styles: 0, animations: 0 }],
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      // style="..." lo bloquea la CSP (style-src 'self'). Se usan clases de Tailwind.
      '@angular-eslint/template/no-inline-styles': ['error', { allowNgStyle: false, allowBindToStyle: true }],
      '@angular-eslint/template/prefer-control-flow': 'error',
    },
  },
]);
