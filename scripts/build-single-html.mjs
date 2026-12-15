import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const outHtmlPath = path.join(projectRoot, 'FC_DYNASTY_MANAGER.html');

function getMaxWidth(artName) {
  if (artName === 'pitch-turf') return 1024;
  if (artName === 'stage-enhance') return 1120;
  return 480;
}

function encodeArtAsDataUri(artName, tmpDir) {
  const srcPng = path.join(projectRoot, 'public', 'art', `${artName}.png`);
  if (!fs.existsSync(srcPng)) {
    throw new Error(`Referenced art asset not found: ${srcPng}`);
  }
  const srcBytes = fs.statSync(srcPng).size;
  const maxW = getMaxWidth(artName);
  const outWebp = path.join(tmpDir, `${artName}.webp`);

  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        srcPng,
        '-vf',
        `scale='min(${maxW},iw)':-1:flags=lanczos`,
        '-c:v',
        'libwebp',
        '-quality',
        '82',
        '-compression_level',
        '6',
        outWebp,
      ],
      { stdio: 'pipe' }
    );
    const webpBuf = fs.readFileSync(outWebp);
    return {
      dataUri: `data:image/webp;base64,${webpBuf.toString('base64')}`,
      srcBytes,
      outBytes: webpBuf.length,
      format: 'webp',
    };
  } catch (err) {
    console.warn(`[build-single-html] ffmpeg WebP failed for ${artName}, falling back to PNG: ${err?.message || err}`);
    const pngBuf = fs.readFileSync(srcPng);
    return {
      dataUri: `data:image/png;base64,${pngBuf.toString('base64')}`,
      srcBytes,
      outBytes: pngBuf.length,
      format: 'png',
    };
  }
}

async function main() {
  const buildResult = await build({
    configFile: false,
    root: projectRoot,
    base: './',
    publicDir: false,
    mode: 'production',
    plugins: [react()],
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      write: false,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      sourcemap: false,
      minify: 'esbuild',
      rollupOptions: {
        input: path.resolve(projectRoot, 'src/main.tsx'),
        output: {
          format: 'iife',
          name: 'FCDynastyManager',
          inlineDynamicImports: true,
          entryFileNames: 'bundle.js',
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  });

  const outputs = (Array.isArray(buildResult) ? buildResult : [buildResult]).flatMap(
    (item) => item.output ?? []
  );

  const chunks = outputs.filter((o) => o.type === 'chunk');
  if (chunks.length !== 1) {
    throw new Error(`Expected exactly 1 IIFE JS chunk, got ${chunks.length}`);
  }

  let jsCode = chunks[0].code;
  const cssAssets = outputs.filter(
    (o) => o.type === 'asset' && o.fileName.endsWith('.css')
  );
  let cssCode = cssAssets
    .map((asset) =>
      typeof asset.source === 'string'
        ? asset.source
        : Buffer.from(asset.source).toString('utf8')
    )
    .join('\n');

  const jsArtRe = /(['"])(\/art\/([a-zA-Z0-9._-]+)\.png)\1/g;
  const cssArtRe = /url\(\s*(['"]?)(\/art\/([a-zA-Z0-9._-]+)\.png)\1\s*\)/g;

  const jsArtNames = new Set();
  const cssArtNames = new Set();

  for (const match of jsCode.matchAll(jsArtRe)) {
    jsArtNames.add(match[3]);
  }
  for (const match of cssCode.matchAll(cssArtRe)) {
    cssArtNames.add(match[3]);
  }

  const allArtNames = Array.from(new Set([...jsArtNames, ...cssArtNames])).sort();

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fc-html-art-'));
  const encodedAssets = new Map();
  let totalSrcBytes = 0;
  let totalOutBytes = 0;

  try {
    for (const artName of allArtNames) {
      const encoded = encodeArtAsDataUri(artName, tmpDir);
      encodedAssets.set(artName, encoded);
      totalSrcBytes += encoded.srcBytes;
      totalOutBytes += encoded.outBytes;
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  if (cssArtNames.size > 0) {
    const cssVarDecls = [];
    for (const artName of Array.from(cssArtNames).sort()) {
      const safeName = artName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const { dataUri } = encodedAssets.get(artName);
      cssVarDecls.push(`--fc-art-${safeName}:url("${dataUri}")`);
    }
    cssCode = `:root{${cssVarDecls.join(';')}}\n` +
      cssCode.replace(cssArtRe, (_m, _q, _full, artName) => {
        const safeName = artName.replace(/[^a-zA-Z0-9_-]/g, '_');
        return `var(--fc-art-${safeName})`;
      });
  }

  const jsArtMap = {};
  for (const artName of Array.from(jsArtNames).sort()) {
    jsArtMap[artName] = encodedAssets.get(artName).dataUri;
  }

  if (jsArtNames.size > 0) {
    jsCode = jsCode.replace(jsArtRe, (_m, _q, _full, artName) => {
      return `(window.__FC_ART__[${JSON.stringify(artName)}])`;
    });
  }

  if (/[A-Za-z0-9_$]window\.__FC_ART__/.test(jsCode)) {
    throw new Error('Fused keyword before window.__FC_ART__ in bundled JS');
  }

  const leftoverArtRe = /\/art\/[a-zA-Z0-9._-]+\.png/;
  if (leftoverArtRe.test(cssCode)) {
    throw new Error('Unreplaced /art/*.png reference remained in bundled CSS');
  }
  if (leftoverArtRe.test(jsCode)) {
    throw new Error('Unreplaced /art/*.png reference remained in bundled JS');
  }

  const fullJs = `window.__FC_ART__=${JSON.stringify(jsArtMap)};\n${jsCode}`;

  new vm.Script(fullJs, { filename: 'fc_dynasty_manager.inline.js' });

  const safeCss = cssCode.replace(/<\/(style)/gi, '<\\/$1');
  const safeJs = fullJs.replace(/<\/(script)/gi, '<\\/$1');

  const html = [
    '<!doctype html>',
    '<html lang="ko">',
    '  <head>',
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />',
    '    <meta name="theme-color" content="#0b0d12" />',
    '    <title>FC DYNASTY MANAGER — 축구 카드 컬렉션 &amp; 매니저</title>',
    '    <link rel="preconnect" href="https://fonts.googleapis.com" />',
    '    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
    '    <link',
    '      href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"',
    '      rel="stylesheet"',
    '    />',
    '    <link',
    '      rel="stylesheet"',
    '      href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css"',
    '    />',
    '    <style>',
    safeCss,
    '    </style>',
    '  </head>',
    '  <body>',
    '    <div id="root"></div>',
    '    <script>',
    safeJs,
    '    </script>',
    '  </body>',
    '</html>',
    '',
  ].join('\n');

  fs.writeFileSync(outHtmlPath, html, 'utf8');

  const htmlBytes = Buffer.byteLength(html, 'utf8');
  console.log('');
  console.log('=== Single HTML Build Summary ===');
  console.log(`Output      : ${outHtmlPath}`);
  console.log(`JS bundle   : ${(Buffer.byteLength(jsCode, 'utf8') / 1024).toFixed(1)} KB`);
  console.log(`CSS bundle  : ${(Buffer.byteLength(cssCode, 'utf8') / 1024).toFixed(1)} KB`);
  console.log(
    `Inlined art : ${allArtNames.length} assets (${(totalSrcBytes / 1024).toFixed(1)} KB PNG -> ${(totalOutBytes / 1024).toFixed(1)} KB)`
  );
  console.log(`Final HTML  : ${(htmlBytes / (1024 * 1024)).toFixed(2)} MB (${htmlBytes} bytes)`);
  console.log(`Art names   : ${allArtNames.join(', ')}`);
}

main().catch((err) => {
  console.error('[build-single-html] Failed:', err);
  process.exit(1);
});
