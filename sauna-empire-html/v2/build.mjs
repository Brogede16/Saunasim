// Bundles the game, Three.js, styles and fonts into one self-contained HTML file.
// node build.mjs          -> dist/Sauna Empire.html (+ dist/index.html for a local server)
// node build.mjs --watch  -> rebuilds on change
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const watch = process.argv.includes('--watch');
const dev = process.argv.includes('--dev') || watch;

const FONTS = [
  ['Fredoka', 500, 'fredoka/files/fredoka-latin-500-normal.woff2'],
  ['Fredoka', 600, 'fredoka/files/fredoka-latin-600-normal.woff2'],
  ['Nunito', 400, 'nunito/files/nunito-latin-400-normal.woff2'],
  ['Nunito', 600, 'nunito/files/nunito-latin-600-normal.woff2'],
  ['Nunito', 700, 'nunito/files/nunito-latin-700-normal.woff2'],
  ['Nunito', 800, 'nunito/files/nunito-latin-800-normal.woff2'],
];

function fontCSS() {
  return FONTS.map(([family, weight, file]) => {
    const data = fs.readFileSync(path.join(root, 'node_modules/@fontsource', file)).toString('base64');
    return `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
  }).join('\n');
}

async function bundle() {
  const t0 = Date.now();
  const result = await esbuild.build({
    entryPoints: [path.join(root, 'src/main.js')],
    bundle: true,
    format: 'iife',
    minify: !dev,
    target: ['es2020', 'safari15'],
    write: false,
    legalComments: 'none',
    logLevel: 'warning',
  });
  const js = result.outputFiles[0].text;
  const css = fontCSS() + '\n' + fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    .replace('/*STYLE*/', () => css)
    .replace('/*SCRIPT*/', () => js.replace(/<\/script/gi, '<\\/script'));
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist/Sauna Empire.html'), html);
  fs.writeFileSync(path.join(root, 'dist/index.html'), html);
  console.log(`Built dist/Sauna Empire.html (${Math.round(Buffer.byteLength(html) / 1024)} KB) in ${Date.now() - t0} ms`);
}

if (watch) {
  await bundle().catch(e => console.error(e.message));
  let timer = null;
  fs.watch(path.join(root, 'src'), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => bundle().catch(e => console.error(e.message)), 120);
  });
  fs.watch(path.join(root, 'index.html'), () => bundle().catch(e => console.error(e.message)));
  console.log('Watching src/ for changes…');
} else {
  await bundle();
}
