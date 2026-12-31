// Packs the game into one readable page, dist/ant-colony.html, that can be opened or hosted anywhere.
import { readFileSync as read, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const known = {};
const wrap = name => {
  const out = [];
  const src = read(`js/${name}.js`, 'utf8')
    .replace(/^import (\{[^}]+\}) from '\.\/(\w+)\.js';$/gm, (_, what, from) => {
      for (const id of what.match(/\w+/g)) if (!known[from]?.includes(id)) throw new Error(`${name}.js imports ${id}, which ${from}.js doesn't export on a line of its own`);
      return `const ${what} = $${from};`;
    })
    .replace(/^export ((?:async )?(?:function|class|const|let) (\w+))/gm, (_, decl, id) => { out.push(id); return decl; });
  known[name] = out;
  if (/^(import|export) /m.test(src)) throw new Error(`${name}.js has an import or export this script can't pack`);
  return `// ===== ${name}.js =====\nconst $${name} = (() => {\n${src}\nreturn { ${out.join(', ')} };\n})();\n`;
};

// Leaves first: each file may only use the ones before it.
const code = ['config', 'maps', 'recap', 'sim', 'ai', 'audio', 'music', 'nature', 'danger', 'render', 'campaign', 'daily', 'count', 'postcard', 'coach', 'title', 'logo', 'main'].map(wrap).join('\n');
const html = read('index.html', 'utf8')
  .replace(/<!-- site only -->[^]*<!-- \/site only -->\n/, '') // links to files the single page doesn't carry
  .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${read('css/style.css', 'utf8')}</style>`)
  .replace('<script type="module" src="js/main.js"></script>', () => `<script type="module">\n${code}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/ant-colony.html', html);
console.log(`dist/ant-colony.html, ${(html.length / 1024).toFixed(0)} KB`);
