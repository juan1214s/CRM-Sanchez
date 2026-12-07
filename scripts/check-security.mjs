// Revisa el código fuente en busca de construcciones que abren la puerta a XSS o a fugas
// de la sesión. Corre en `npm run verify` y falla con la lista de hallazgos.
//
// Por qué un script y no solo ESLint: las plantillas HTML de Angular no tienen una regla
// que prohíba [innerHTML], y este chequeo cubre .ts y .html con una sola lista.
// Uso: node scripts/check-security.mjs [carpeta]   (por defecto, src)

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.argv[2] ?? 'src';

const rules = [
  { pattern: /\[innerHTML\]|\[outerHTML\]|\.innerHTML\s*=|\.outerHTML\s*=/, why: 'inserta HTML sin escapar (XSS)' },
  { pattern: /insertAdjacentHTML|document\.write/, why: 'inserta HTML sin escapar (XSS)' },
  { pattern: /bypassSecurityTrust/, why: 'desactiva el saneamiento de Angular' },
  { pattern: /\beval\s*\(|new Function\s*\(/, why: 'ejecuta texto como código y rompe la CSP' },
  { pattern: /localStorage|sessionStorage/, why: 'la sesión vive solo en la cookie HttpOnly; nada sensible se guarda en el navegador' },
  { pattern: /withCredentials\s*:\s*true/, why: 'el front y la API comparten origen; credenciales entre orígenes no deberían hacer falta' },
];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(ts|html)$/.test(name) && !name.endsWith('.spec.ts')) yield path;
  }
}

const findings = [];
for (const file of files(root)) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      for (const rule of rules) {
        if (rule.pattern.test(line)) findings.push(`${relative('.', file)}:${index + 1}  ${rule.why}\n    ${line.trim()}`);
      }
    });
}

if (findings.length > 0) {
  console.error(`check-security: ${findings.length} hallazgo(s)\n\n${findings.join('\n\n')}`);
  process.exit(1);
}
console.log('check-security: sin hallazgos');
