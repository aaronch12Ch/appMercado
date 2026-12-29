// Revisa los nombres de archivos y carpetas (sección 4 de la especificación).
import { execFileSync } from 'node:child_process';

const toolFiles = new Set([
  'package.json', 'package-lock.json', 'angular.json', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.spec.json',
  'main.ts', 'playwright.config.ts', 'main.server.ts', 'server.ts', 'index.html', 'styles.css', 'favicon.ico', 'robots.txt', 'render.yaml', 'eslint.config.js',
  'Dockerfile', 'compose.yml', 'capacitor.config.json', 'render.yaml', 'README.md', '.gitignore', '.dockerignore', '.editorconfig',
  '.prettierrc', '.postcssrc.json', '.env.example',
]);
// Rutas cuyo nombre exacto lo exige un estándar (Android busca este archivo para abrir los enlaces en la app).
const standardPaths = new Set(['public/.well-known/assetlinks.json']);
const pascal = /^[A-Z][A-Za-z0-9]*(\.[a-z0-9]+)+$/;
const camel = /^\.?[a-z][A-Za-z0-9]*$/;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  // android/ lo genera Capacitor y sigue los nombres que exige Android.
  .filter((path) => path && !path.startsWith('android/') && !standardPaths.has(path));
const problems = files.flatMap((path) => {
  const folders = path.split('/');
  const name = folders.pop();
  const found = folders.filter((folder) => !camel.test(folder)).map((folder) => `carpeta '${folder}' en ${path}`);
  return toolFiles.has(name) || pascal.test(name) ? found : [...found, `archivo ${path}`];
});
problems.forEach((problem) => console.error('Nombre no permitido:', problem));
console.log(`${files.length} archivos revisados, ${problems.length} problemas`);
process.exit(problems.length ? 1 : 0);
