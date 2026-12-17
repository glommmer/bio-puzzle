import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
const dist = new URL('../dist/', import.meta.url);
const html = readFileSync(new URL('index.html', dist), 'utf8');
const assets = readdirSync(new URL('assets/', dist));
let out = html;
for (const file of assets) {
  const content = readFileSync(new URL(`assets/${file}`, dist), 'utf8');
  if (file.endsWith('.js')) out = out.replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/, `<script type="module">${content.replaceAll('</script>', '<\\/script>')}</script>`);
  if (file.endsWith('.css')) out = out.replace(/<link[^>]*href="[^"]*"[^>]*>/, `<style>${content}</style>`);
}
mkdirSync(new URL('../dist-preview/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist-preview/bio-puzzle-v2.1.html', import.meta.url), out);
console.log('dist-preview/bio-puzzle-v2.1.html');
