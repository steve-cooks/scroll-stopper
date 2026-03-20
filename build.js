const esbuild = require('esbuild');
const fs = require('fs');

async function build() {
  await esbuild.build({
    entryPoints: ['src/content.ts'],
    bundle: true,
    outfile: 'dist/content.js',
    format: 'iife',
    target: ['chrome100'],
    minify: false
  });

  fs.mkdirSync('dist', { recursive: true });
  fs.copyFileSync('manifest.json', 'dist/manifest.json');

  console.log('Build complete');
}

build().catch((error) => {
  console.error(error);
  process.exit(1);
});
