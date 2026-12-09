// Собирает игру в один самодостаточный HTML-файл (можно открыть двойным кликом).
import fs from 'node:fs';
import path from 'node:path';

const dist = 'dist';
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const assets = fs.readdirSync(path.join(dist, 'assets'));
const cssFile = assets.find((f) => f.endsWith('.css'));
const jsFile = assets.find((f) => f.endsWith('.js'));
if (!cssFile || !jsFile) throw new Error('dist не собран — сначала npm run build');

const css = fs.readFileSync(path.join(dist, 'assets', cssFile), 'utf8');
const js = fs.readFileSync(path.join(dist, 'assets', jsFile), 'utf8');

let out = html.replace(/<link[^>]*rel="stylesheet"[^>]*>/, `<style>\n${css}\n</style>`);
out = out.replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/, '');
out = out.replace('</body>', `<script>\n${js}\n</script>\n</body>`);

fs.mkdirSync('release', { recursive: true });
fs.writeFileSync('release/bitghoul.html', out);
// корень репозитория — стартовая страница GitHub Pages
fs.writeFileSync('index.html', out);
console.log(`release/bitghoul.html — ${(out.length / 1024).toFixed(1)} KB, внешних ссылок: ${(out.match(/(href|src)="(?!data:)[^"]*"/g) || []).length}`);
