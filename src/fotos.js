// Fotos no nosso armazenamento (Cloudflare R2, bucket lv-loja-fotos) — 09/12/2026.
// A loja mostra toda foto pelo proprio endereco: /fotos/<caminho>. O caminho e' o mesmo da Nuvemshop
// (products/..., themes/..., rte/...), entao da pra saber de onde cada uma veio.
// - Leitura: R2. Se ainda nao estiver la, busca na Nuvemshop, GUARDA no R2 e entrega (nada quebra).
// - Copia em massa: POST /api/admin/fotos/copiar (X-Scheduler-Key), por lotes, ate tudo estar no R2.
//   Precisa terminar ANTES de cancelar a Nuvemshop.
import { BANNERS } from './banners.js';

// Prefixos da loja nos CDNs da Nuvemshop (os dois servem os mesmos arquivos).
const CDN = /^(?:https?:)?\/\/(?:acdn-us\.mitiendanube\.com|d2r9epyceweg5n\.cloudfront\.net|acdn\.mitiendanube\.com|dcdn-us\.mitiendanube\.com)\/stores\/002\/556\/611\//i;
const ORIGEM_CDN = 'https://acdn-us.mitiendanube.com/stores/002/556/611/';
// Tamanhos que a vitrine usa (img() em views.js). 1024 = o original "-1024-1024".
export const TAMANHOS = [240, 480, 640, 1024];

// Fotos de produto em PNG/JPG viram WebP: a Nuvemshop tem a mesma foto, do mesmo tamanho, em .webp
// 3 a 8 vezes mais leve (medido em 09/12/2026: 630 KB jpg -> 249 KB webp; 295 KB png -> 35 KB webp).
export function emWebp(k) {
  return /^products\//.test(k) ? k.replace(/-(\d+-0|1024-1024)\.(png|jpe?g)$/i, '-$1.webp') : k;
}

export function chaveDe(src) {
  const s = String(src || '');
  return CDN.test(s) ? emWebp(s.replace(CDN, '').split('?')[0]) : null;
}

// URL de foto que a pagina usa: /fotos/<chave> para fotos da loja; qualquer outra fica como esta.
export function foto(src) {
  const k = chaveDe(src);
  return k ? '/fotos/' + k : String(src || '');
}

// Troca os enderecos da Nuvemshop dentro de um HTML (paginas institucionais, descricao de produto).
export function fotosNoHtml(html) {
  return String(html || '').replace(/(?:https?:)?\/\/(?:acdn-us\.mitiendanube\.com|d2r9epyceweg5n\.cloudfront\.net|acdn\.mitiendanube\.com|dcdn-us\.mitiendanube\.com)\/stores\/002\/556\/611\/([^"'\s)>]+)/gi, '/fotos/$1');
}

const TIPOS = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif' };
const tipoDe = (k) => TIPOS[String(k).split('.').pop().toLowerCase()] || 'application/octet-stream';
// Nome guardado no R2 = caminho DECODIFICADO (espaco de verdade, nao %20). Nada de '..', controle ou barra no inicio.
const chaveValida = (k) => !!k && k.length < 400 && k.indexOf('..') < 0 && k.charAt(0) !== '/' && !/[\u0000-\u001f\\<>"]/.test(k);
const decodifica = (k) => { try { return decodeURIComponent(k); } catch (_) { return k; } };

// Busca na Nuvemshop e guarda no R2. Devolve { ok, tamanho } ou { ok:false, status }.
export async function copiarUma(env, chave) {
  const ua = { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LV-Loja/0.6)' } };
  let r = await fetch(ORIGEM_CDN + encodeURI(chave), ua);
  // WebP de produto que nao exista: tenta o original (jpg/png) e guarda com o tipo certo no mesmo nome
  if (!r.ok && /^products\/.*\.webp$/i.test(chave)) {
    for (const ext of ['jpg', 'png', 'jpeg']) {
      const r2 = await fetch(ORIGEM_CDN + encodeURI(chave.replace(/\.webp$/i, '.' + ext)), ua);
      if (r2.ok) { r = r2; break; }
    }
  }
  if (!r.ok) return { ok: false, status: r.status };
  const corpo = await r.arrayBuffer();
  if (!corpo.byteLength) return { ok: false, status: 204 };
  await env.FOTOS.put(chave, corpo, { httpMetadata: { contentType: r.headers.get('content-type') || tipoDe(chave), cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: { origem: 'nuvemshop', copiado_em: new Date().toISOString() } });
  return { ok: true, tamanho: corpo.byteLength, corpo, tipo: r.headers.get('content-type') || tipoDe(chave) };
}

// GET /fotos/<chave>
export async function servirFoto(env, ctx, chave) {
  if (!env.FOTOS || !chaveValida(chave)) return new Response('foto não encontrada', { status: 404 });
  const h = { 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*' };
  const o = await env.FOTOS.get(chave);
  if (o) {
    h['content-type'] = (o.httpMetadata && o.httpMetadata.contentType) || tipoDe(chave);
    h.etag = o.httpEtag;
    return new Response(o.body, { headers: h });
  }
  // ainda nao copiada: busca na Nuvemshop, guarda e entrega
  try {
    const c = await copiarUma(env, chave);
    if (!c.ok) return new Response('foto não encontrada', { status: 404, headers: { 'cache-control': 'public, max-age=300' } });
    h['content-type'] = c.tipo; h['x-foto'] = 'copiada-agora';
    return new Response(c.corpo, { headers: h });
  } catch (e) {
    return new Response('foto indisponível', { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}

// Todas as chaves que a loja usa: fotos dos produtos em cada tamanho, banners e imagens das paginas.
export async function todasAsChaves(env) {
  const set = new Set();
  const prods = (await env.DB.prepare('SELECT imagens FROM produtos WHERE ativo = 1 ORDER BY id').all()).results || [];
  for (const p of prods) {
    let ims = []; try { ims = JSON.parse(p.imagens || '[]'); } catch (_) {}
    for (const im of ims) {
      const k = chaveDe(im.src); if (!k) continue;
      for (const t of TAMANHOS) set.add(emWebp(t >= 1024 ? k : k.replace(/-1024-1024\.(webp|png|jpg|jpeg)$/i, '-' + t + '-0.$1')));
    }
  }
  for (const b of BANNERS) for (const s of [b.desktop, b.mobile]) { const k = chaveDe(s); if (k) set.add(k); }
  try {
    const pags = (await env.DB.prepare('SELECT conteudo FROM paginas').all()).results || [];
    // parenteses fazem parte de nomes como "indique e ganhe oficial(1).png": so corta o ')' que sobra (url(...) do CSS)
    const fecha = (u) => { while (u.endsWith(')') && (u.split('(').length < u.split(')').length)) u = u.slice(0, -1); return u; };
    for (const p of pags) for (const m of String(p.conteudo || '').matchAll(/\/fotos\/([^"'\s>]+)|(?:https?:)?\/\/[^"'\s>]+/g)) {
      const k = m[1] ? fecha(m[1]) : chaveDe(fecha(m[0])); if (k) set.add(k);
    }
  } catch (_) {}
  return [...new Set([...set].map(decodifica))].filter(chaveValida).sort();
}

// Copia um lote: comeca em 'inicio' (posicao na lista) e para depois de 'maxBuscas' downloads.
export async function copiarLote(env, inicio, maxBuscas) {
  const chaves = await todasAsChaves(env);
  let i = Math.max(0, Number(inicio) || 0), buscas = 0, copiadas = 0, ja = 0, bytes = 0, ops = 0;
  const falhas = [];
  const max = Math.max(1, Math.min(Number(maxBuscas) || 40, 900));
  // a Cloudflare limita ~1000 operacoes por chamada: cada consulta ao R2 conta 1, cada copia ~2 (baixar + gravar)
  while (i < chaves.length && buscas < max && ops < 880) {
    // confere de 6 em 6 o que ja esta no R2 e copia o que falta, em paralelo (limite de 6 conexoes)
    const grupo = chaves.slice(i, i + 6);
    const existe = await Promise.all(grupo.map((k) => env.FOTOS.head(k)));
    const faltam = grupo.filter((k, n) => !existe[n]);
    ja += grupo.length - faltam.length;
    const res = await Promise.all(faltam.map((k) => copiarUma(env, k).catch((e) => ({ ok: false, status: String(e.message).slice(0, 80) }))));
    res.forEach((r, n) => { if (r.ok) { copiadas++; bytes += r.tamanho; } else falhas.push({ chave: faltam[n], status: r.status }); });
    buscas += faltam.length; i += grupo.length; ops += grupo.length + 2 * faltam.length;
  }
  return { total: chaves.length, proximo: i, terminou: i >= chaves.length, copiadas, ja_estavam: ja, falhas, bytes };
}
