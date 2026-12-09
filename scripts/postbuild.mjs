// Vite собирает entry dev.html -> dist/dev.html; сайту нужен index.html.
import fs from 'node:fs';
if (fs.existsSync('dist/dev.html')) {
  fs.renameSync('dist/dev.html', 'dist/index.html');
  console.log('dist/dev.html -> dist/index.html');
}
