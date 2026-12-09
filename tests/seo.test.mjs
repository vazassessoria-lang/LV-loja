// SEO: sitemap, robots, dados estruturados, redirecionamentos e paginas institucionais. Rodar: node --no-warnings tests/seo.test.mjs
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { garantirSchema, normalizarProduto } from '../src/catalogo.js';
import { d1Falso } from './d1_falso.mjs';
import { gtinValido, caminhosCategorias, robotsTxt, textoDe } from '../src/seo.js';
import { extrairPagina, limparHtml } from '../src/paginas.js';

const env = { DB: d1Falso(), DASHBOARD_URL: 'https://painel', LOJA_NOINDEX: '1', FRETE_GRATIS_ACIMA: '599' };
await garantirSchema(env);
const db = env.DB._db;
db.exec(`INSERT INTO categorias (id, handle, nome, parent, seo_titulo, seo_descricao) VALUES
  (1,'saias','Saias',0,'Saias Femininas | Leticia Vaz',NULL),(2,'shorts','Shorts',1,NULL,NULL),(3,'basicos2','básicos',2,NULL,NULL),
  (4,'shorts','Shorts',0,NULL,NULL)`);
const n = normalizarProduto({
  id: 9, handle: { pt: 'shorts-saia' }, name: { pt: 'Shorts Saia Franzido' }, description: { pt: '<p>Shorts saia <b>lindo</b> &amp; confortável.</p>' },
  attributes: [{ pt: 'Tamanho' }], images: [{ id: 1, src: 'https://acdn/s-1024-1024.jpg', position: 1 }], categories: [{ id: 3 }],
  variants: [
    { id: 1, sku: 'SS-P', barcode: '7893958886801', price: '118.99', stock_management: false, values: [{ pt: 'P' }] },
    { id: 2, sku: 'SS-M', barcode: '123', price: '118.99', stock_management: true, stock: 0, values: [{ pt: 'M' }] },
  ],
});
db.prepare(`INSERT INTO produtos (id, handle, nome, descricao, preco, imagens, categorias, variantes, atributos, disponivel, crossdocking, ativo, atualizado_em, criado_em)
  VALUES (9,'shorts-saia','Shorts Saia Franzido',?,118.99,?, '[3]', ?, ?, 1, 0, 1, '2026-12-08T10:00:00Z', '2026-12-01')`).run(n.descricao, JSON.stringify(n.imagens), JSON.stringify(n.variantes), JSON.stringify(n.atributos));
db.prepare('INSERT INTO produto_categoria VALUES (9, 3)').run();

const req = async (p, opt) => {
  opt = opt || {};
  const r = await worker.fetch(new Request('https://lv-loja.vazassessoria.workers.dev' + p, { method: opt.method || 'GET', headers: opt.headers || {}, body: opt.body, redirect: 'manual' }), env, {});
  return { st: r.status, t: await r.text(), h: r.headers };
};
const ld = (t) => [...t.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

// GTIN
assert.equal(gtinValido('7893958886801'), '7893958886801'); assert.equal(gtinValido('7893958886802'), null); assert.equal(gtinValido('123'), null);
assert.equal(textoDe('<p>a <b>b</b>&nbsp;c</p>'), 'a b c');
// robots
assert.equal(robotsTxt({ LOJA_NOINDEX: '1' }), 'User-agent: *\nDisallow: /\n');
const rb = robotsTxt({}); assert.match(rb, /Sitemap: https:\/\/www\.leticiavazstore\.com\.br\/sitemap\.xml/); assert.match(rb, /Disallow: \/finalizar\//); assert.doesNotMatch(rb, /Disallow: \/\n/);
let r = await req('/robots.txt'); assert.equal(r.t, 'User-agent: *\nDisallow: /\n', 'em teste continua tudo bloqueado');
// caminhos de categoria (3 niveis)
assert.deepEqual(caminhosCategorias([{ id: 1, handle: 'saias', parent: 0 }, { id: 2, handle: 'shorts', parent: 1 }, { id: 3, handle: 'basicos2', parent: 2 }]), ['/saias/', '/saias/shorts/', '/saias/shorts/basicos2/']);
// categoria de 3 niveis: abre, migalha completa, titulo/descricao no padrao da Nuvemshop
r = await req('/saias/shorts/basicos2/');
assert.equal(r.st, 200); assert.match(r.t, /<title>Comprar básicos em Leticia Vaz Store \| Moda Feminina<\/title>/);
assert.match(r.t, /content="Compre online básicos por R\$118,99\. Temos shorts saia franzido e mais\. Faça seu pedido e pague-o online\."/);
assert.match(r.t, /<a href="\/saias\/">Saias<\/a> \/ <a href="\/saias\/shorts\/">Shorts<\/a> \/ básicos/);
assert.deepEqual(ld(r.t)[0].itemListElement.map((x) => x.item), ['https://www.leticiavazstore.com.br/', 'https://www.leticiavazstore.com.br/saias/', 'https://www.leticiavazstore.com.br/saias/shorts/', 'https://www.leticiavazstore.com.br/saias/shorts/basicos2/']);
assert.match(r.t, /rel="canonical" href="https:\/\/www\.leticiavazstore\.com\.br\/saias\/shorts\/basicos2\/"/);
r = await req('/saias/'); assert.match(r.t, /<title>Saias Femininas \| Leticia Vaz<\/title>/, 'titulo de SEO da Nuvemshop');
// produto: uma oferta por variacao, GTIN so se valido, sem titulo duplicado
r = await req('/produtos/shorts-saia/');
assert.match(r.t, /<title>Shorts Saia Franzido \| Leticia Vaz Store<\/title>/);
assert.match(r.t, /<meta name="description" content="Shorts saia lindo &amp; confortável\.">/);
assert.match(r.t, /property="og:type" content="product"/); assert.match(r.t, /product:price:amount" content="118\.99"/);
const prod = ld(r.t).find((x) => x['@type'] === 'Product');
assert.equal(prod.sku, 'SS-P'); assert.equal(prod.offers.length, 2);
assert.deepEqual(prod.offers.map((o) => [o.sku, o.gtin13 || null, o.price, o.availability.split('/').pop()]), [['SS-P', '7893958886801', '118.99', 'InStock'], ['SS-M', null, '118.99', 'OutOfStock']]);
assert.equal(prod.description, 'Shorts saia lindo & confortável.');
// home
r = await req('/'); const lh = ld(r.t); assert.ok(lh.some((x) => x['@type'] === 'WebSite' && x.potentialAction)); assert.ok(lh.some((x) => x['@type'] === 'Organization'));
assert.match(r.t, /Moda feminina premium: vestidos, blusas/);
// sitemap
r = await req('/sitemap.xml'); assert.equal(r.st, 200); assert.match(r.h.get('content-type'), /xml/);
for (const u of ['/', '/produtos/', '/contato/', '/saias/', '/saias/shorts/', '/saias/shorts/basicos2/', '/shorts/', '/produtos/shorts-saia/']) assert.ok(r.t.includes('<loc>https://www.leticiavazstore.com.br' + u + '</loc>'), u);
assert.match(r.t, /<lastmod>2026-12-08<\/lastmod><image:image><image:loc>https:\/\/acdn\/s-1024-1024\.jpg<\/image:loc>/);
// redirecionamentos da Nuvemshop
const loc = (x) => x.h.get('location').replace('https://lv-loja.vazassessoria.workers.dev', '');
r = await req('/search/?q=vestido%20preto'); assert.equal(r.st, 301); assert.equal(loc(r), '/busca?q=vestido%20preto');
r = await req('/account/login/'); assert.equal(r.st, 301); assert.equal(loc(r), '/conta/');
r = await req('/comprar/'); assert.equal(r.st, 301); assert.equal(loc(r), '/carrinho/');
r = await req('/checkout/v3/start/123'); assert.equal(r.st, 301); assert.equal(loc(r), '/carrinho/');
r = await req('/saias/page/3/'); assert.equal(r.st, 301); assert.equal(loc(r), '/saias/');
r = await req('/lv-club/'); assert.equal(r.st, 302); assert.equal(r.h.get('location'), '/fidelidade-lv-club/');
r = await req('/contato/'); assert.equal(r.st, 200); assert.match(r.t, /vendas@lvstore\.com\.br/);
r = await req('/produtos/'); assert.equal(r.st, 200); assert.match(r.t, /Shorts Saia Franzido/);
r = await req('/nao-existe/'); assert.equal(r.st, 404);
// paginas institucionais: extracao do tema da Nuvemshop
const tema = (titulo, miolo) => `<html><head><meta name="description" content="Desc &quot;x&quot;"></head><body><div class="container"><section class="page-header" data-store="page-title"><h1 class="h2">${titulo}</h1></section></div>
<section class="user-content pb-5"><div class="container"><div class="row"><div class="col-md-8">${miolo}</div></div></div></section><script>rodape()</script></body></html>`;
const ex = extrairPagina(tema('Trocas e Devoluções', '<div class="a"><p onclick="x()">Troca = cupom</p><script>alert(1)</script><a href="javascript:alert(1)">x</a></div><p>fim</p>'));
assert.equal(ex.titulo, 'Trocas e Devoluções'); assert.equal(ex.descricao, 'Desc "x"');
assert.equal(ex.conteudo, '<div class="a"><p>Troca = cupom</p><a href="#">x</a></div><p>fim</p>');
assert.equal(extrairPagina('<html>sem molde</html>'), null);
assert.equal(limparHtml('<iframe src="x"></iframe><img src="a.jpg" onerror="y()">'), '<img src="a.jpg">');
assert.equal(limparHtml('<img src="//cdn/x.png"><a href=\'//site/y\'>'), '<img src="https://cdn/x.png"><a href=\'https://site/y\'>');
// importacao pela rota de admin (site atual falso)
const real = globalThis.fetch;
globalThis.fetch = async (u) => {
  u = String(u);
  if (u === 'https://www.leticiavazstore.com.br/trocas-e-devolucoes/') return new Response(tema('Trocas e Devoluções', '<h2>Como trocar</h2><p>Em até 30 dias.</p>'));
  if (u === 'https://www.leticiavazstore.com.br/imagens_email/') return new Response(tema('imagens_email', '<img src="https://x/a.png">'));
  return new Response('nao', { status: 404 });
};
r = await req('/api/admin/paginas/importar', { method: 'POST', body: '{}' }); assert.equal(r.st, 401);
r = await req('/api/admin/paginas/importar', { method: 'POST', headers: { 'X-Scheduler-Key': 'lvprod-9Mn4Vy3Q', 'content-type': 'application/json' }, body: JSON.stringify({ handles: ['trocas-e-devolucoes', 'imagens_email', 'sumiu'] }) });
globalThis.fetch = real;
const imp = JSON.parse(r.t).paginas;
assert.deepEqual(imp.map((x) => [x.handle, x.ok]), [['trocas-e-devolucoes', true], ['imagens_email', true], ['sumiu', false]]);
r = await req('/trocas-e-devolucoes/'); assert.equal(r.st, 200); assert.match(r.t, /<h1>Trocas e Devoluções<\/h1>/); assert.match(r.t, /Em até 30 dias/);
assert.match(r.t, /<title>Trocas e Devoluções \| Leticia Vaz Store<\/title>/);
r = await req('/sitemap.xml'); assert.ok(r.t.includes('/trocas-e-devolucoes/</loc>')); assert.ok(!r.t.includes('imagens_email'), 'pagina interna fora do sitemap');
env.LOJA_NOINDEX = '0';
r = await req('/imagens_email/'); assert.match(r.t, /<meta name="robots" content="noindex, nofollow">/);
r = await req('/trocas-e-devolucoes/'); assert.doesNotMatch(r.t, /name="robots"/, 'depois da virada a pagina entra no Google');
console.log('OK - todos os testes de SEO passaram');
