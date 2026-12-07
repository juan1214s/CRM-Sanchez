// Lee los encabezados de seguridad del primer bloque de código bajo "## Encabezados para
// producción" en docs/seguridad.md. Lo usan scripts/serve-prod.mjs (para servirlos) y
// e2e/csp.spec.ts (para comprobar que salen): así la documentación es la única fuente.
//
// Es CommonJS para que lo puedan importar las dos: Playwright compila las pruebas como CommonJS.
'use strict';

const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function documentedHeaders(markdown = readFileSync(join(__dirname, '..', 'docs', 'seguridad.md'), 'utf8')) {
  const section = markdown.split('## Encabezados para producción')[1];
  const block = section && section.match(/```\r?\n([\s\S]*?)```/);
  if (!block) throw new Error('No se encontró el bloque de encabezados en docs/seguridad.md');
  return Object.fromEntries(
    block[1]
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const at = line.indexOf(':');
        return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
      }),
  );
}

module.exports = { documentedHeaders };
