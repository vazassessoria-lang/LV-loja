// Paginas institucionais (09/12/2026). A API de Paginas da Nuvemshop volta vazia pra esta loja, entao o
// conteudo e' copiado do proprio site atual (molde "user-content" do tema) e fica guardado no D1.
// Importar ANTES da virada do dominio (depois o endereco antigo passa a ser esta loja):
//   POST /api/admin/paginas/importar  (X-Scheduler-Key)
export const ORIGEM = 'https://www.leticiavazstore.com.br';

// Paginas de texto que existem hoje na Nuvemshop (sitemap de 09/12/2026).
export const PAGINAS_IMPORTAR = ['trocas-e-devolucoes', 'politica-de-privacidade', 'quem-somos', 'fidelidade-lv-club',
  'cupons-leticia-vaz-store', 'imprensa', 'influ-lv', 'acoes-sustentaveis', 'imagens_email'];
// So pra uso interno (imagens dos e-mails): abre, mas fora do Google.
const PAGINAS_NOINDEX = ['imagens_email'];

// Paginas que hoje sao programas rodando no navegador (LV Club, quiz, avaliacao, feed de video):
// redirecionamento TEMPORARIO (302) ate cada uma ganhar versao aqui. 302 = o Google nao troca de vez.
export const REDIRECIONAR_TEMP = {
  'lv-club': '/fidelidade-lv-club/', premios: '/fidelidade-lv-club/',
  quiz1: '/', 'quiz-fantasmas': '/', 'video-commerce': '/', lp: '/', writereview: '/', 'steal-the-look': '/', // HTML quebrado na Nuvemshop
};

export async function garantirSchemaPaginas(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS paginas (handle TEXT PRIMARY KEY, titulo TEXT, descricao TEXT,
    conteudo TEXT, noindex INTEGER DEFAULT 0, importado_em TEXT DEFAULT (datetime('now')))`).run();
}

const semTags = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const desfazEntidades = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// Tira script, iframe, eventos (onclick=...) e links javascript: — o resto (texto, imagem, estilo) fica igual.
export function limparHtml(c) {
  return String(c || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<(iframe|object|embed|form)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|link|meta)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"')
    .replace(/(href|src)=(["'])\/\//gi, '$1=$2https://')
    .trim();
}

// Pega titulo (h1), descricao (meta) e o conteudo da pagina do tema da Nuvemshop.
export function extrairPagina(html) {
  const i = html.indexOf('<section class="user-content');
  if (i < 0) return null;
  const marca = '<div class="col-md-8">';
  const j = html.indexOf(marca, i);
  if (j < 0) return null;
  // acha o </div> que fecha a col-md-8 contando as <div> abertas no meio
  const re = /<div\b|<\/div>/gi; re.lastIndex = j + marca.length;
  let prof = 1, m, fim = -1;
  while ((m = re.exec(html))) { prof += m[0][1] === '/' ? -1 : 1; if (prof === 0) { fim = m.index; break; } }
  if (fim < 0) return null;
  const conteudo = html.slice(j + marca.length, fim);
  const h1 = html.match(/data-store="page-title"[\s\S]*?<h1[^>]*>([\s\S]*?)<\/h1>/);
  const md = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  return { titulo: semTags(h1 ? h1[1] : ''), descricao: desfazEntidades(md ? md[1] : '').slice(0, 300), conteudo: limparHtml(conteudo) };
}

export async function importarPaginas(env, handles, origem) {
  await garantirSchemaPaginas(env);
  const out = [];
  for (const h of handles || PAGINAS_IMPORTAR) {
    try {
      const r = await fetch((origem || ORIGEM) + '/' + h + '/', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LV-Loja/0.5)' } });
      if (!r.ok) { out.push({ handle: h, ok: false, erro: 'HTTP ' + r.status }); continue; }
      const p = extrairPagina(await r.text());
      if (!p || !p.conteudo) { out.push({ handle: h, ok: false, erro: 'conteudo nao encontrado' }); continue; }
      await env.DB.prepare(`INSERT INTO paginas (handle, titulo, descricao, conteudo, noindex) VALUES (?,?,?,?,?)
        ON CONFLICT(handle) DO UPDATE SET titulo=excluded.titulo, descricao=excluded.descricao, conteudo=excluded.conteudo, noindex=excluded.noindex, importado_em=datetime('now')`)
        .bind(h, p.titulo, p.descricao, p.conteudo, PAGINAS_NOINDEX.indexOf(h) >= 0 ? 1 : 0).run();
      out.push({ handle: h, ok: true, titulo: p.titulo, tamanho: p.conteudo.length });
    } catch (e) { out.push({ handle: h, ok: false, erro: String(e.message).slice(0, 200) }); }
  }
  return out;
}

export async function paginaPorHandle(env, handle) {
  try { return await env.DB.prepare('SELECT * FROM paginas WHERE handle = ?').bind(handle).first(); }
  catch (_) { return null; } // tabela ainda nao criada
}

export async function listarPaginas(env) {
  try { return (await env.DB.prepare('SELECT handle, importado_em FROM paginas WHERE noindex = 0 ORDER BY handle').all()).results || []; }
  catch (_) { return []; }
}
