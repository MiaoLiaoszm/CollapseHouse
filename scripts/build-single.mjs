import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const templatePath = path.join(root, 'dev.html');

const result = await build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true,
  format: 'iife',
  target: ['es2019'],
  minify: true,
  write: false,
  legalComments: 'none',
  logLevel: 'info',
});

const js = result.outputFiles[0].text;
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
let html = fs.readFileSync(templatePath, 'utf8');

html = html
  .replace(/\s*<div class="file-notice"[^>]*>[\s\S]*?<\/div>/g, '')
  .replace(/\s*<script data-dev-guard>[\s\S]*?<\/script>/g, '')
  .replace(
    '    <link rel="stylesheet" href="./style.css" />',
    () => '    <style>\n' + css.trim() + '\n    </style>'
  )
  .replace(
    '    <script type="module" src="./src/main.js"></script>',
    () => '    <script>\n' + js.trim() + '\n    </script>'
  );

if (html.includes('src/main.js') || html.includes('./style.css')) {
  throw new Error('打包失败：模板替换未生效，产物仍依赖外部文件');
}

fs.writeFileSync(path.join(root, 'index.html'), html);

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(path.join(distDir, 'index.html'), html);

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
console.log(`\n单文件产物: index.html + dist/index.html  (${kb(html.length)})`);
console.log('双击 index.html 即可游玩，也可部署到任意静态服务器。\n');