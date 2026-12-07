// Proxy de `ng serve`: /api y /auth van a la API, para que front y API compartan origen
// (la cookie de sesión es SameSite=Strict; ver docs/decisiones.md).
//
// Por defecto apunta a la API local en :5207. Las pruebas de punta a punta levantan otra API
// contra una base aparte y la indican con CRM_API_URL (ver e2e/README.md).
const target = process.env.CRM_API_URL ?? 'http://localhost:5207';

export default {
  '/api/': { target, secure: false },
  '/auth/': { target, secure: false },
};
