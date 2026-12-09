// SEO (09/12/2026): sitemap.xml, robots.txt e dados estruturados (schema.org) pro Google.
// As URLs saem SEMPRE no dominio final (www.leticiavazstore.com.br), igual ao canonical das paginas,
// pra virada do dominio nao trocar nenhum endereco que o Google ja conhece.
import { esc } from './util.js';
import { listarPaginas } from './paginas.js';
import { foto } from './fotos.js';

// Foto em endereco completo (Google, compartilhamento). Enquanto a loja esta em teste o dominio final ainda e'
// a Nuvemshop, entao usa a foto original; depois da virada, a nossa (/fotos/ no R2).
export function fotoAbs(env, src) {
  if (!src) return src;
  if (env && env.LOJA_NOINDEX === '1') return String(src).replace(/^\/\//, 'https://');
  const f = foto(src);
  return f.charAt(0) === '/' ? DOMINIO + f : f;
}

export const DOMINIO = 'https://www.leticiavazstore.com.br';
const ORG = { '@type': 'Organization', name: 'Leticia Vaz Store', url: DOMINIO + '/', logo: DOMINIO + '/static/logo.webp',
  sameAs: ['https://instagram.com/lvstore'], legalName: 'Nicole Riccio Vaz Ltda', taxID: '22.766.280/0001-86' };

// Areas privadas/funcionais fora do Google (sacola, conta, checkout, busca interna).
export function robotsTxt(env) {
  if (env.LOJA_NOINDEX === '1') return 'User-agent: *\nDisallow: /\n';
  return 'User-agent: *\nAllow: /\nDisallow: /carrinho/\nDisallow: /conta/\nDisallow: /finalizar/\nDisallow: /pedido/\nDisallow: /busca\n\nSitemap: ' + DOMINIO + '/sitemap.xml\n';
}

// Caminho completo de cada categoria (/pai/filha/neta/), igual a Nuvemshop.
export function caminhosCategorias(cats) {
  const porId = new Map(cats.map((c) => [Number(c.id), c]));
  const cache = new Map();
  const caminho = (c, prof) => {
    if (cache.has(c.id)) return cache.get(c.id);
    const pai = c.parent ? porId.get(Number(c.parent)) : null;
    const r = (pai && prof < 6 ? caminho(pai, prof + 1) : '/') + c.handle + '/';
    cache.set(c.id, r); return r;
  };
  return cats.filter((c) => c.handle).map((c) => caminho(c, 0));
}

const dataW3c = (s) => { const d = String(s || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; };
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function sitemapXml(env) {
  const prods = (await env.DB.prepare('SELECT handle, nome, imagens, atualizado_em FROM produtos WHERE ativo = 1 ORDER BY criado_em DESC').all()).results || [];
  const cats = (await env.DB.prepare('SELECT id, handle, parent FROM categorias').all()).results || [];
  const pags = await listarPaginas(env);
  const linhas = [];
  const url = (loc, extra) => linhas.push('<url><loc>' + xml(DOMINIO + loc) + '</loc>' + (extra || '') + '</url>');
  url('/', '<changefreq>daily</changefreq><priority>1.0</priority>');
  url('/produtos/', '<changefreq>daily</changefreq>');
  url('/contato/');
  for (const p of pags) url('/' + p.handle + '/');
  for (const c of [...new Set(caminhosCategorias(cats))]) url(c, '<changefreq>daily</changefreq>');
  for (const p of prods) {
    let img = null; try { img = (JSON.parse(p.imagens || '[]')[0] || {}).src; } catch (_) {}
    const lm = dataW3c(p.atualizado_em);
    url('/produtos/' + p.handle + '/', (lm ? '<lastmod>' + lm + '</lastmod>' : '') +
      (img ? '<image:image><image:loc>' + xml(fotoAbs(env, img)) + '</image:loc><image:title>' + xml(p.nome || '') + '</image:title></image:image>' : ''));
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + linhas.join('\n') + '\n</urlset>\n';
}

export function ldScript(obj) {
  return '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
}

export function migalhas(itens) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: itens.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x[0], item: DOMINIO + x[1] })) };
}

export function ldHome() {
  return [Object.assign({ '@context': 'https://schema.org' }, ORG),
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Leticia Vaz Store', url: DOMINIO + '/',
      potentialAction: { '@type': 'SearchAction', target: DOMINIO + '/busca?q={search_term_string}', 'query-input': 'required name=search_term_string' } }];
}

// GTIN valido (8/12/13/14 digitos com digito verificador certo) ou null.
export function gtinValido(g) {
  const d = String(g || '').replace(/\D/g, '');
  if ([8, 12, 13, 14].indexOf(d.length) < 0 || String(g).replace(/\s/g, '') !== d) return null;
  let s = 0; const corpo = d.slice(0, -1);
  for (let i = 0; i < corpo.length; i++) s += Number(corpo[corpo.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (s % 10)) % 10 === Number(d.slice(-1)) ? d : null;
}

// Produto com uma oferta por variacao (preco, estoque, SKU, GTIN) — formato que o Google usa no Shopping gratis.
export function ldProduto(p, descricaoTexto, env) {
  const url = DOMINIO + '/produtos/' + p.handle + '/';
  const ofertas = p.variantes.map((v) => {
    const o = { '@type': 'Offer', url: url + '?variant=' + v.id, priceCurrency: 'BRL', price: Number(v.preco).toFixed(2),
      availability: v.disponivel ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: 'Leticia Vaz Store' } };
    if (v.sku) o.sku = v.sku;
    const g = gtinValido(v.gtin); if (g) o['gtin' + (g.length === 14 ? 14 : g.length === 8 ? 8 : 13)] = g.length === 12 ? '0' + g : g;
    return o;
  });
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.nome, url,
    image: p.imagens.slice(0, 6).map((i) => fotoAbs(env, i.src)), brand: { '@type': 'Brand', name: 'Leticia Vaz Store' },
    sku: (p.variantes[0] && p.variantes[0].sku) || String(p.id), productID: String(p.id),
    offers: ofertas.length ? ofertas : { '@type': 'Offer', url, priceCurrency: 'BRL', price: Number(p.preco).toFixed(2), availability: p.disponivel ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } };
  if (descricaoTexto) ld.description = descricaoTexto.slice(0, 5000);
  return ld;
}

// Texto puro da descricao (pra meta description e schema).
export function textoDe(html, max) {
  const t = String(html || '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  if (!max || t.length <= max) return t;
  const c = t.slice(0, max - 1); const k = c.lastIndexOf(' ');
  return (k > max * 0.6 ? c.slice(0, k) : c) + '…';
}

export function metaOg(o) {
  return ['<meta property="og:site_name" content="Leticia Vaz Store">', '<meta property="og:locale" content="pt_BR">',
    '<meta property="og:type" content="' + esc(o.tipo || 'website') + '">', '<meta property="og:title" content="' + esc(o.titulo) + '">',
    o.descricao ? '<meta property="og:description" content="' + esc(o.descricao) + '">' : '',
    '<meta property="og:url" content="' + esc(o.url) + '">', o.imagem ? '<meta property="og:image" content="' + esc(o.imagem) + '">' : '',
    o.preco ? '<meta property="product:price:amount" content="' + Number(o.preco).toFixed(2) + '"><meta property="product:price:currency" content="BRL">' : '',
    '<meta name="twitter:card" content="summary_large_image">'].filter(Boolean).join('\n');
}
