// Uso: node scripts/check-prices.mjs
// Compara data/products.mjs com a loja ao vivo: existe? preço, preço "de", estoque, frete grátis.
import { products } from '../data/products.mjs';
const out = [];
async function check(p) {
  const url = `https://lavirico.com.br/produtos/${p.u}/`;
  let res; try { res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, redirect: 'follow' }); } catch (e) { return { u: p.u, err: String(e) }; }
  if (!res.ok) return { u: p.u, status: res.status };
  const h = (await res.text()).replace(/&quot;/g, '"');
  const price = h.match(/"price":\s*"([\d.]+)"/)?.[1];
  const avail = h.match(/"availability":\s*"https:\/\/schema\.org\/(\w+)"/)?.[1];
  const cmp = h.match(/"compare_at_price_number":(\d+(?:\.\d+)?)/)?.[1];
  const free = /"free_shipping":true/.test(h);
  return { u: p.u, status: res.status, final: res.url, price: price && +price, cmp: cmp && +cmp, out: avail ? avail !== 'InStock' : undefined, free };
}
const results = [];
for (let i = 0; i < products.length; i += 6) results.push(...await Promise.all(products.slice(i, i + 6).map(check)));
for (const r of results) {
  const p = products.find(x => x.u === r.u);
  const diffs = [];
  if (r.status !== 200) diffs.push(`HTTP ${r.status || r.err}`);
  else {
    if (r.final && !r.final.includes(r.u)) diffs.push(`redireciona p/ ${r.final}`);
    if (r.price !== p.p) diffs.push(`preço ${p.p} -> ${r.price}`);
    if ((r.cmp || 0) !== (p.c || 0) && !(r.cmp && r.cmp <= r.price)) diffs.push(`de ${p.c || 0} -> ${r.cmp || 0}`);
    if (!!r.out !== !!p.so) diffs.push(`esgotado ${!!p.so} -> ${!!r.out}`);
    if (r.free !== !!p.fg) diffs.push(`frete grátis ${!!p.fg} -> ${r.free}`);
  }
  if (diffs.length) out.push(`${r.u}: ${diffs.join('; ')}`);
}
console.log(`${products.length} produtos conferidos, ${out.length} com diferença`);
console.log(out.join('\n'));
console.log(JSON.stringify(results));
