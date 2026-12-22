// Gera index.html e catalogo.html a partir de src/*.html e data/products.mjs
// Uso: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { products } from './data/products.mjs';
import { statSync } from 'node:fs';

// o catálogo em PDF (node scripts/catalogo-pdf.mjs) e o seu tamanho, mostrado ao lado do link
const pdfSize = (statSync('Catalogo-Lavi-Rico.pdf').size / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '\u00a0MB';

const live = products.filter(p => p.p > 0);
const bySlug = Object.fromEntries(live.map(p => [p.u, p]));
const brl = v => 'R$\u00a0' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const store = u => `https://lavirico.com.br/produtos/${u}/`;
const off = p => (p.c && p.c > p.p) ? Math.round((1 - p.p / p.c) * 100) : 0;
const get = s => { const p = bySlug[s.trim().replace('*', '')]; if (!p) throw new Error('produto não encontrado ou sem preço: ' + s.trim()); return p; };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function card(p, { lazy = true, cls = 'span-3' } = {}) {
  const pct = off(p);
  const tag = p.so ? '<span class="pc__tag pc__tag--out">Esgotado</span>'
    : p.fg ? '<span class="pc__tag">Frete grátis</span>'
    : pct >= 5 ? `<span class="pc__tag">${pct}% off</span>` : '';
  const was = (p.c && p.c > p.p) ? `<s>${brl(p.c)}</s>` : '';
  const inst = p.p >= 300 ? `<span class="pc__inst">ou 12x de ${brl(Math.round(p.p / 12 * 100) / 100)}</span>` : '';
  return `<a class="tile pc ${cls}" href="${store(p.u)}" data-brand="${p.b}" data-g="${p.g}">
  <span class="tile__media pc__media">${tag}<img src="${p.img}" alt="${esc(p.n)}" width="1024" height="1024"${lazy ? ' loading="lazy"' : ''}></span>
  <span class="pc__body"><span class="pc__brand">${p.b}</span><span class="pc__name">${esc(p.n.replace(/^(Technos|Forlan|Condor|Mormaii) /, ''))}</span>
  <span class="pc__price">${was}<b>${brl(p.p)}</b></span>${inst}</span>
</a>`;
}

function fill(tpl) {
  return tpl
    .replace(/\{\{cards:([^}]+)\}\}/g, (_, list) => list.split(',').map(s => {
      const big = s.trim().endsWith('*');
      return card(get(s), { cls: big ? 'span-6 pc--big' : 'span-3' });
    }).join('\n'))
    .replace(/\{\{catalog\}\}/g, () => live
      .slice().sort((a, b) => (!!a.so - !!b.so) || (b.p - a.p))
      .map(p => card(p, { cls: '' })).join('\n'))
    .replace(/\{\{count\}\}/g, String(live.length))
    .replace(/\{\{pdfSize\}\}/g, pdfSize)
    .replace(/\{\{from:(\w+)\}\}/g, (_, b) => brl(Math.min(...live.filter(p => p.b === b).map(p => p.p))))
    .replace(/\{\{fromShort:(\w+)\}\}/g, (_, b) => 'R$\u00a0' + Math.min(...live.filter(p => p.b === b).map(p => p.p)).toLocaleString('pt-BR'))
    .replace(/\{\{price:([^}]+)\}\}/g, (_, s) => brl(get(s).p))
    .replace(/\{\{url:([^}]+)\}\}/g, (_, s) => store(s.trim()))
    .replace(/\{\{img:([^}]+)\}\}/g, (_, s) => get(s).img);
}

// Política de segurança (CSP): só arquivos deste site; cada <script> inline entra pelo seu hash.
function csp(html) {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  const policy = ["default-src 'self'", `script-src 'self' ${hashes.join(' ')}`.trim(), "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:", "font-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'",
    "form-action 'none'", 'upgrade-insecure-requests'].join('; ');
  return html.replace('{{csp}}', policy);
}

for (const f of ['index.html', 'catalogo.html', 'privacidade.html']) {
  writeFileSync(f, csp(fill(readFileSync('src/' + f, 'utf8'))));
  console.log('ok', f);
}
