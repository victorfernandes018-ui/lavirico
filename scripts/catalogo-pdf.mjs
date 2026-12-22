// Gera o catálogo em PDF (A4) com foto, preço e parcelas dos relógios disponíveis.
// Uso: node scripts/catalogo-pdf.mjs  (precisa do Google Chrome instalado)
// Saída: Catalogo-Lavi-Rico.pdf na pasta do projeto. Só entram os modelos com preço e em estoque.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { products } from '../data/products.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'Catalogo-Lavi-Rico.pdf');
const PER_PAGE = 12;
const DATE = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const MONTH = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });

const brl = v => 'R$\u00a0' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const store = u => `https://lavirico.com.br/produtos/${u}/`;
const off = p => (p.c && p.c > p.p) ? Math.round((1 - p.p / p.c) * 100) : 0;

const BRANDS = [
  ['Forlan', 'Forlan Swiss Made', 'Feito na Suíça: cronógrafos, fase da lua e o Virenza com diamantes.'],
  ['Technos', 'Technos', 'Automáticos, Heritage, TS Carbon e a linha feminina Boutique.'],
  ['Condor', 'Condor', 'Femininos dourados e rosé, vários em kit com semijoia.'],
  ['Mormaii', 'Mormaii', 'Pulseira de lona ou silicone, para o dia a dia.'],
];
const live = products.filter(p => p.p > 0 && !p.so);

function card(p) {
  const pct = off(p);
  const tag = p.fg ? 'Frete grátis' : pct >= 5 ? `${pct}% off` : '';
  return `<a class="card" href="${store(p.u)}">
  <span class="ph">${tag ? `<span class="tag">${tag}</span>` : ''}<img src="${p.img}" alt=""></span>
  <span class="name">${esc(p.n.replace(/^(Technos|Forlan|Condor|Mormaii) /, ''))}</span>
  <span class="price">${p.c > p.p ? `<s>${brl(p.c)}</s>` : ''}<b>${brl(p.p)}</b></span>
  ${p.p >= 300 ? `<span class="inst">ou 12x de ${brl(Math.round(p.p / 12 * 100) / 100)} no cartão</span>` : '<span class="inst">&nbsp;</span>'}
</a>`;
}

let pageNo = 1;
const foot = () => `<footer><span>Lavi Rico Relógios · lavirico.com.br · WhatsApp (19) 97125-0650</span><span>${++pageNo}</span></footer>`;

// 4 por fileira, 3 fileiras por página; uma marca pequena divide a página com a anterior quando cabe
const COLS = 4, ROWS = 3;
const blocks = [];   // cada página: lista de { title, line, list, cont }
let page = null, used = 0;
for (const [b, title, line] of BRANDS) {
  const list = live.filter(p => p.b === b).sort((x, y) => y.p - x.p);
  for (let i = 0; i < list.length; i += PER_PAGE) {
    const part = list.slice(i, i + PER_PAGE), rows = Math.ceil(part.length / COLS);
    if (!page || used + rows + 0.5 > ROWS + 0.5) { page = []; blocks.push(page); used = 0; } else used += 0.5;   // um título a mais pesa meia fileira
    page.push({ title, line: i === 0 ? `${line} ${list.length} modelos.` : '', list: part, cont: i > 0 });
    used += rows;
  }
}
const pages = blocks.map(bs => `<section class="page">
${bs.map((s, k) => `  <header class="bh${k ? ' bh--next' : ''}"><h2>${s.title}${s.cont ? ' <span class="cont">continuação</span>' : ''}</h2>${s.line ? `<p>${s.line}</p>` : ''}</header>
  <div class="grid">${s.list.map(card).join('\n')}</div>`).join('\n')}
  ${foot()}
</section>`);

const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Catálogo Lavi Rico Relógios</title>
<link rel="stylesheet" href="css/fonts.css">
<style>
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
:root { --bg: #efebe5; --ink: #1d2a22; --accent: #1f3a2c; --muted: #5d665f; --line: #d9d2c6; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { background: var(--bg); color: var(--ink); font: 400 10pt/1.35 'Jost', system-ui, sans-serif; }
a { color: inherit; text-decoration: none; }
.page { position: relative; width: 210mm; height: 297mm; padding: 16mm 14mm 20mm; page-break-after: always; overflow: hidden; }
h1, h2 { font-family: 'EB Garamond', Georgia, serif; font-weight: 400; letter-spacing: -0.01em; }
/* capa */
.cover { padding: 0; color: #f3efe8; background: #1d2a22; }
.cover__bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.cover__panel { position: absolute; left: 14mm; right: 14mm; bottom: 18mm; padding: 14mm 12mm; background: var(--accent); border-radius: 4mm; }
.cover__logo { position: absolute; top: 14mm; left: 14mm; width: 52mm; padding: 4mm 5mm; background: var(--bg); border-radius: 3mm; }
.cover h1 { font-size: 40pt; line-height: 1.02; margin-bottom: 5mm; }
.cover p { font-size: 11.5pt; max-width: 130mm; color: #d7dcd5; }
.cover .meta { margin-top: 8mm; font-size: 9pt; color: #b9c2ba; }
/* páginas de marca */
.bh { display: flex; align-items: baseline; justify-content: space-between; gap: 8mm; padding-bottom: 5mm; margin-bottom: 7mm; border-bottom: 1px solid var(--line); }
.bh--next { margin-top: 10mm; }
.bh h2 { font-size: 26pt; line-height: 1; white-space: nowrap; }
.bh .cont { font: 400 10pt 'Jost', sans-serif; color: var(--muted); }
.bh p { color: var(--muted); max-width: 95mm; text-align: right; }
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8mm 5mm; }
.card { display: flex; flex-direction: column; gap: 1.2mm; break-inside: avoid; }
.ph { position: relative; display: block; aspect-ratio: 1; background: #fff; border-radius: 3mm; overflow: hidden; margin-bottom: 1.5mm; }
.ph img { width: 100%; height: 100%; object-fit: contain; padding: 6%; }
.tag { position: absolute; top: 2mm; left: 2mm; padding: .5mm 2mm; border-radius: 9mm; background: var(--accent); color: #fff; font-size: 7pt; font-weight: 500; }
.name { font-weight: 500; font-size: 8.5pt; line-height: 1.25; min-height: 2.5em; }
.price { display: flex; flex-wrap: wrap; column-gap: 2mm; align-items: baseline; font-variant-numeric: tabular-nums; }
.price s { color: var(--muted); font-size: 8.5pt; }
.price b { font: 500 12pt 'EB Garamond', serif; }
.inst { color: var(--muted); font-size: 7.5pt; font-variant-numeric: tabular-nums; }
footer { position: absolute; left: 14mm; right: 14mm; bottom: 9mm; display: flex; justify-content: space-between; padding-top: 3mm; border-top: 1px solid var(--line); color: var(--muted); font-size: 8pt; }
/* como comprar */
.buy h2 { font-size: 30pt; margin-bottom: 8mm; }
.rows { list-style: none; border-top: 1px solid var(--line); }
.rows li { display: flex; justify-content: space-between; gap: 10mm; padding: 4.5mm 0; border-bottom: 1px solid var(--line); font-size: 11pt; }
.rows li span:first-child { color: var(--muted); }
.rows li span:last-child { text-align: right; }
.note { margin-top: 10mm; color: var(--muted); font-size: 9pt; max-width: 150mm; }
.cta { display: inline-block; margin-top: 10mm; padding: 4mm 8mm; background: var(--accent); color: #fff; border-radius: 2mm; font-weight: 500; }
</style>
<script>
// deixa o PDF leve: cada foto vira um JPEG do tamanho em que é impressa (cerca de 300 dpi)
addEventListener('load', () => {
  for (const img of document.images) {
    const max = img.closest('.cover') ? 1600 : 520, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const g = c.getContext('2d'); if (!img.closest('.cover')) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    img.src = c.toDataURL(img.src.endsWith('.png') ? 'image/png' : 'image/jpeg', 0.82);
  }
});
</script>
</head><body>
<section class="page cover">
  <img class="cover__bg" src="img/hero.jpg" alt="">
  <img class="cover__logo" src="img/logo.png" alt="Lavi Rico Relógios">
  <div class="cover__panel">
    <h1>Catálogo de relógios</h1>
    <p>Technos, Forlan Swiss Made, Condor e Mormaii. ${live.length} modelos originais, em até 12x no cartão, com atendimento direto pelo WhatsApp.</p>
    <p class="meta">${MONTH[0].toUpperCase() + MONTH.slice(1)} · preços conferidos em ${DATE}</p>
  </div>
</section>
${pages.join('\n')}
<section class="page buy">
  <h2>Como comprar</h2>
  <ul class="rows">
    <li><span>Na loja</span><span>Toque no relógio do catálogo ou acesse lavirico.com.br</span></li>
    <li><span>Pelo WhatsApp</span><span>(19) 97125-0650</span></li>
    <li><span>Parcelamento</span><span>Até 12x no cartão</span></li>
    <li><span>Garantia</span><span>12 meses</span></li>
    <li><span>Frete</span><span>Calculado pelo CEP no carrinho</span></li>
    <li><span>Instagram</span><span>@relogioslavirico</span></li>
  </ul>
  <a class="cta" href="https://wa.me/5519971250650">Chamar no WhatsApp</a>
  <p class="note">Preços conferidos em ${DATE} e sujeitos a alteração e ao estoque da loja. Valem os preços e condições mostrados em lavirico.com.br no momento da compra. Lavi Rico Relógios · CNPJ 54.345.430/0001-74.</p>
  ${foot()}
</section>
</body></html>`;

// serve a pasta do projeto, abre no Chrome sem janela e imprime em PDF
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/__catalogo.html') { res.writeHead(200, { 'content-type': TYPES['.html'] }); return res.end(html); }
  try { const body = readFileSync(join(ROOT, path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const url = `http://127.0.0.1:${server.address().port}/__catalogo.html`;

const profile = mkdtempSync(join(tmpdir(), 'lr-pdf-'));
try {
  // o próprio Chrome imprime: --print-to-pdf espera a página, as fontes e as fotos carregarem
  await new Promise((res, rej) => {
    const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${profile}`,
      '--no-first-run', '--no-pdf-header-footer', '--virtual-time-budget=15000', `--print-to-pdf=${OUT}`, url], { stdio: 'ignore' });
    const t = setTimeout(() => { chrome.kill(); rej(new Error('o Chrome não terminou o PDF em 2 minutos')); }, 120000);
    chrome.on('exit', code => { clearTimeout(t); code === 0 ? res() : rej(new Error('o Chrome saiu com erro ' + code)); });
  });
  if (process.argv.includes('--html')) writeFileSync(join(ROOT, 'Catalogo-Lavi-Rico.html'), html);
  console.log(`ok ${OUT}: ${live.length} modelos, ${pages.length + 2} páginas`);
} finally { server.close(); rmSync(profile, { recursive: true, force: true }); }
