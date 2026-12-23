// Builds landing.html from src/: styles and page logic go inside the page, the 3D body stays a separate file that loads later.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const at = (p) => new URL(p, import.meta.url).pathname;
const js = async (entry, format) => (await build({ entryPoints: [at(entry)], bundle: true, minify: true, format, target: ['chrome90', 'safari14', 'firefox90'], write: false, legalComments: 'eof', logLevel: 'error' })).outputFiles[0].text;
const css = async (entry) => (await build({ entryPoints: [at(entry)], bundle: true, minify: true, target: ['chrome90', 'safari14'], write: false, external: ['*.woff2'], logLevel: 'error' })).outputFiles[0].text;
const body = await js('body3d.js', 'esm'); writeFileSync(at('../assets/home/body3d.js'), body);
if (process.argv.includes('body')) { console.log('body3d.js', body.length); process.exit(); }
const [c, j] = await Promise.all([css('home.css'), js('home.js', 'iife')]);
const part = (n) => readFileSync(at(`parts/${n}`), 'utf8').trim();
const page = readFileSync(at('landing.src.html'), 'utf8').replace('<!--MARK-->', () => part('mark.svg')).replaceAll('<!--STORES-->', () => part('stores.html')).replace('<!--QR-->', () => part('qr.svg')).replace('/*CSS*/', () => c.trim()).replace('/*JS*/', () => j.trim().replaceAll('</script', '<\\/script'));
writeFileSync(at('../landing.html'), page); console.log('landing.html', page.length, 'body3d.js', body.length);
