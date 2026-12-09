// Fotos no R2: /fotos/<chave>, copia automatica e copia em massa. Rodar: node --no-warnings tests/fotos.test.mjs
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { garantirSchema, normalizarProduto } from '../src/catalogo.js';
import { d1Falso } from './d1_falso.mjs';
import { foto, fotosNoHtml, chaveDe, todasAsChaves } from '../src/fotos.js';
import { fotoAbs } from '../src/seo.js';
import { BANNERS } from '../src/banners.js';

const CDN = 'https://acdn-us.mitiendanube.com/stores/002/556/611/';
// R2 falso
const r2 = new Map(); let puts = 0;
const FOTOS = {
  async get(k) { const o = r2.get(k); return o ? { body: o.corpo, httpMetadata: o.meta, httpEtag: '"e1"' } : null; },
  async head(k) { return r2.has(k) ? { key: k } : null; },
  async put(k, corpo, opt) { puts++; r2.set(k, { corpo, meta: opt.httpMetadata }); },
};
const env = { DB: d1Falso(), FOTOS, DASHBOARD_URL: 'https://painel', LOJA_NOINDEX: '1', FRETE_GRATIS_ACIMA: '599' };
await garantirSchema(env);
const n = normalizarProduto({ id: 9, handle: { pt: 'blusa-x' }, name: { pt: 'Blusa X' }, attributes: [], categories: [],
  images: [{ id: 1, src: '//acdn-us.mitiendanube.com/stores/002/556/611/products/blusa-a-1024-1024.jpg', position: 1 }, { id: 2, src: CDN + 'products/blusa-b-1024-1024.webp', position: 2 }],
  variants: [{ id: 1, sku: 'BX', price: '100', stock_management: false, values: [] }] });
env.DB._db.prepare(`INSERT INTO produtos (id, handle, nome, preco, imagens, categorias, variantes, atributos, disponivel, crossdocking, ativo, criado_em)
  VALUES (9,'blusa-x','Blusa X',100,?, '[]', ?, '[]', 1, 0, 1, '2026-12-01')`).run(JSON.stringify(n.imagens), JSON.stringify(n.variantes));

let buscas = [];
globalThis.fetch = async (u) => {
  u = String(u); buscas.push(u);
  if (u.includes('sumiu')) return new Response('x', { status: 404 });
  if (u.endsWith('so-jpg-1024-1024.webp')) return new Response('x', { status: 404 });
  if (u.endsWith('so-jpg-1024-1024.jpg')) return new Response(new Uint8Array([9]), { headers: { 'content-type': 'image/jpeg' } });
  if (u.startsWith(CDN)) return new Response(new Uint8Array([1, 2, 3, 4]), { headers: { 'content-type': 'image/webp' } });
  throw new Error('fetch inesperado ' + u);
};
const req = async (p, opt) => {
  opt = opt || {};
  const r = await worker.fetch(new Request('https://lv-loja.vazassessoria.workers.dev' + p, { method: opt.method || 'GET', headers: opt.headers || {}, body: opt.body }), env, { waitUntil() {} });
  return r;
};

// enderecos
assert.equal(foto(CDN + 'products/a-480-0.webp'), '/fotos/products/a-480-0.webp');
assert.equal(foto(CDN + 'products/a-1024-1024.png'), '/fotos/products/a-1024-1024.webp', 'png de produto vira webp');
assert.equal(foto(CDN + 'products/a-240-0.jpg'), '/fotos/products/a-240-0.webp', 'jpg de produto vira webp');
assert.equal(foto(CDN + 'rte/a.png'), '/fotos/rte/a.png', 'imagem de pagina fica como esta');
assert.equal(foto('//d2r9epyceweg5n.cloudfront.net/stores/002/556/611/rte/52.png'), '/fotos/rte/52.png');
assert.equal(foto('https://outro.site/x.png'), 'https://outro.site/x.png', 'foto de fora fica como esta');
assert.equal(chaveDe('https://acdn-us.mitiendanube.com/stores/009/999/999/x.png'), null, 'so a nossa loja');
assert.equal(fotosNoHtml('<img src="//d2r9epyceweg5n.cloudfront.net/stores/002/556/611/rte/q.png" style="w"><img src="https://x/y.png">'), '<img src="/fotos/rte/q.png" style="w"><img src="https://x/y.png">');
assert.equal(fotoAbs({ LOJA_NOINDEX: '1' }, '//acdn-us.mitiendanube.com/stores/002/556/611/p.webp'), 'https://acdn-us.mitiendanube.com/stores/002/556/611/p.webp', 'em teste: foto original');
assert.equal(fotoAbs({}, CDN + 'p.webp'), 'https://www.leticiavazstore.com.br/fotos/p.webp', 'depois da virada: a nossa');
// paginas usam /fotos/
let r = await req('/produtos/blusa-x/'); let t = await r.text();
assert.match(t, /src="\/fotos\/products\/blusa-a-1024-1024\.webp"/); assert.doesNotMatch(t, /<img[^>]+src="[^"]*mitiendanube/);
r = await req('/'); t = await r.text(); assert.match(t, /src="\/fotos\/products\/blusa-a-480-0\.webp"/); assert.match(t, /srcset="\/fotos\/themes\/recife\//);
// servir: falta no R2 -> busca na Nuvemshop, guarda e entrega
r = await req('/fotos/products/blusa-a-480-0.webp');
assert.equal(r.status, 200); assert.equal(r.headers.get('x-foto'), 'copiada-agora'); assert.equal(r.headers.get('content-type'), 'image/webp');
assert.equal(r.headers.get('cache-control'), 'public, max-age=31536000, immutable'); assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [1, 2, 3, 4]);
assert.equal(buscas.at(-1), CDN + 'products/blusa-a-480-0.webp'); assert.ok(r2.has('products/blusa-a-480-0.webp'));
const nb = buscas.length;
r = await req('/fotos/products/blusa-a-480-0.webp'); assert.equal(r.status, 200); assert.equal(r.headers.get('x-foto'), null); assert.equal(buscas.length, nb, 'segunda vez vem do R2');
r = await req('/fotos/products/sumiu.webp'); assert.equal(r.status, 404);
r = await req('/fotos/products/so-jpg-1024-1024.webp'); assert.equal(r.status, 200, 'sem webp: usa o jpg'); assert.equal(r.headers.get('content-type'), 'image/jpeg');
r = await req('/fotos/rte/indique%20e%20ganhe%20oficial(1).png'); assert.equal(r.status, 200, 'nome com espaco e parenteses');
assert.equal(buscas.at(-1), CDN + 'rte/indique%20e%20ganhe%20oficial(1).png'); assert.ok(r2.has('rte/indique e ganhe oficial(1).png'));
r = await req('/fotos/a%2F..%2Fsegredo'); assert.equal(r.status, 404, 'nao sai da pasta');
// copia em massa
env.DB._db.exec("CREATE TABLE IF NOT EXISTS paginas (handle TEXT PRIMARY KEY, titulo TEXT, descricao TEXT, conteudo TEXT, noindex INTEGER DEFAULT 0, importado_em TEXT)");
env.DB._db.prepare("INSERT INTO paginas (handle, conteudo) VALUES ('influ', ?)").run('<img src="https://d2r9epyceweg5n.cloudfront.net/stores/002/556/611/rte/indique%20e%20ganhe%20oficial(1).png"><div style="background:url(https://acdn-us.mitiendanube.com/stores/002/556/611/rte/fundo.png)">');
const comPaginas = await todasAsChaves(env);
assert.ok(comPaginas.includes('rte/indique e ganhe oficial(1).png'), 'nome com parenteses inteiro');
assert.ok(comPaginas.includes('rte/fundo.png'), 'url() do CSS sem o parentese de fechar');
env.DB._db.exec('DELETE FROM paginas');
const chaves = await todasAsChaves(env);
assert.equal(chaves.length, 2 * 4 + new Set(BANNERS.flatMap((b) => [b.desktop, b.mobile])).size, '2 fotos x 4 tamanhos + banners (sem repetir)');
r = await req('/api/admin/fotos/copiar', { method: 'POST', body: '{}' }); assert.equal(r.status, 401);
const copiar = async (corpo) => (await req('/api/admin/fotos/copiar', { method: 'POST', headers: { 'X-Scheduler-Key': 'lvprod-9Mn4Vy3Q' }, body: JSON.stringify(corpo) })).json();
let j = await copiar({ inicio: 0, max: 3 });
assert.equal(j.ok, true); assert.equal(j.total, chaves.length); assert.ok(j.copiadas >= 3 && j.copiadas <= 8); assert.equal(j.terminou, false);
let volta = 0;
while (!j.terminou && volta++ < 20) j = await copiar({ inicio: j.proximo, max: 3 });
assert.equal(j.terminou, true);
for (const k of chaves) assert.ok(r2.has(k), 'copiou ' + k);
const p0 = puts; j = await copiar({ inicio: 0, max: 50 }); assert.equal(j.copiadas, 0); assert.equal(j.ja_estavam, chaves.length); assert.equal(puts, p0, 'nao copia de novo');
// tudo ja copiado: o lote para antes do limite de operacoes da Cloudflare (nao consulta milhares de uma vez)
const muitas = Array.from({ length: 2000 }, (_, k) => 'products/m' + k + '-1024-1024.webp');
const imgs = muitas.map((k, n) => ({ id: n, src: CDN + k }));
env.DB._db.prepare('UPDATE produtos SET imagens = ? WHERE id = 9').run(JSON.stringify(imgs));
for (const k of await todasAsChaves(env)) r2.set(k, { corpo: new Uint8Array([1]), meta: {} });
let heads = 0; const h0 = FOTOS.head; FOTOS.head = async (k) => { heads++; return h0(k); };
j = await copiar({ inicio: 0, max: 900 });
assert.ok(heads <= 900, 'consultou ' + heads); assert.equal(j.terminou, false); assert.ok(j.proximo > 0);
FOTOS.head = h0;
console.log('OK - todos os testes de fotos (R2) passaram');
