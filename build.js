const esbuild = require('esbuild');
const fs = require('fs');

async function build() {
  fs.mkdirSync('dist', { recursive: true });

  await esbuild.build({
    entryPoints: ['src/content.ts'],
    bundle: true,
    outfile: 'dist/content.js',
    format: 'iife',
    target: ['chrome100'],
    minify: false
  });

  await esbuild.build({
    entryPoints: ['src/popup.ts'],
    bundle: true,
    outfile: 'dist/popup.js',
    format: 'iife',
    target: ['chrome100'],
    minify: false
  });

  fs.copyFileSync('manifest.json', 'dist/manifest.json');
  fs.copyFileSync('src/popup.html', 'dist/popup.html');
  fs.copyFileSync('src/popup.css', 'dist/popup.css');

  console.log('Build complete');
}

build().catch((error) => {
  console.error(error);
  process.exit(1);
});
