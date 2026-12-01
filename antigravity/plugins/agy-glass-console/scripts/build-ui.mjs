import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const uiDir = path.join(ROOT, 'src', 'ui');
const distDir = path.join(ROOT, 'dist');
fs.mkdirSync(distDir, { recursive: true });

const result = await esbuild.build({
  entryPoints: [path.join(uiDir, 'app.js')],
  bundle: true,
  format: 'esm',
  minify: true,
  target: ['es2022', 'chrome115', 'safari16'],
  write: false,
});

const bundledJs = result.outputFiles[0].text;
const css = fs.readFileSync(path.join(uiDir, 'styles.css'), 'utf8');
const htmlTemplate = fs.readFileSync(path.join(uiDir, 'index.html'), 'utf8');

const finalHtml = htmlTemplate
  .replace('/* __INLINE_CSS__ */', () => css)
  .replace('/* __INLINE_JS__ */', () => bundledJs);

const outPath = path.join(distDir, 'app.html');
fs.writeFileSync(outPath, finalHtml, 'utf8');

const kb = (Buffer.byteLength(finalHtml, 'utf8') / 1024).toFixed(1);
console.log(`[build-ui] Wrote self-contained MCP App HTML: ${outPath} (${kb} KB)`);
