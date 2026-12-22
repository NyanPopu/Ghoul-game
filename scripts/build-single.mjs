// Сборка одного файла: инлайн JS и CSS из dist/dev.html → корневой index.html
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distHtml = resolve(root, 'dist/dev.html');

if (!existsSync(distHtml)) {
  console.error('dist/dev.html не найден — сначала vite build');
  process.exit(1);
}

let html = readFileSync(distHtml, 'utf8');

// CSS
html = html.replace(/<link[^>]+rel="stylesheet"[^>]*>/g, (tag) => {
  const href = tag.match(/href="([^"]+)"/)?.[1];
  if (!href) return tag;
  const p = resolve(root, 'dist', href.replace(/^\.\//, ''));
  if (!existsSync(p)) return tag;
  return `<style>\n${readFileSync(p, 'utf8')}\n</style>`;
});

// JS
html = html.replace(/<script[^>]+src="([^"]+)"[^>]*><\/script>/g, (tag, src) => {
  const p = resolve(root, 'dist', src.replace(/^\.\//, ''));
  if (!existsSync(p)) return tag;
  return `<script type="module">\n${readFileSync(p, 'utf8')}\n</script>`;
});

// favicon-заглушки не нужны
writeFileSync(resolve(root, 'index.html'), html);

const size = (html.length / 1024).toFixed(1);
const externals = (html.match(/https?:\/\/[^"'\s)]+/g) || []).filter((u) => !u.includes('w3.org')).length;
console.log(`index.html — ${size} КБ, внешних ссылок: ${externals}`);
