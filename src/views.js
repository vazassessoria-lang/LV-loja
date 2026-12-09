// Paginas da loja (HTML no servidor = o Google enxerga sem rodar JS).
// Visual proximo da loja atual (tema Recife): preto e branco, Plus Jakarta Sans, faixa preta no topo.
// Regra de marca: NUNCA verde (nem no botao de WhatsApp).
import { esc, brl, parcelas } from './util.js';
import { BANNERS } from './banners.js';
import { STATUS_PEDIDO } from './pedidos.js';
import { DOMINIO, ldScript, ldHome, ldProduto, migalhas, textoDe, metaOg, fotoAbs } from './seo.js';
import { foto, fotosNoHtml } from './fotos.js';

export const MENU = [
  { nome: 'Blusas', h: 'blusas', subs: [['regatas', 'regatas'], ['manga curta', 'manga-curta'], ['manga longa', 'manga-longa2'], ['tricot', 'tricot2']] },
  { nome: 'Tops', h: 'top', subs: [] },
  { nome: 'Bodies', h: 'bodies', subs: [['regatas', 'regatas2'], ['manga curta', 'manga-curta2'], ['manga longa', 'manga-longa1'], ['básicos', 'basicos1'], ['festas', 'festas3']] },
  { nome: 'Calças', h: 'calcas', subs: [['básicas', 'basicas'], ['festas', 'festas5'], ['sports', 'sports'], ['alfaiataria', 'alfaiataria1'], ['couro sintético', 'couro-sintetico1'], ['moletom', 'moletom1'], ['algodão', 'algodao'], ['jeans', 'jeans2']] },
  { nome: 'Casacos', h: 'casacos', subs: [['jaquetas', 'jaquetas1'], ['blazers', 'blazers1'], ['sobretudos', 'sobretudos'], ['pele fake', 'pele-fake'], ['couro sintético', 'couro-sintetico2'], ['alfaiataria', 'alfaiataria'], ['tricot', 'tricot']] },
  { nome: 'Macacões', h: 'macacoes', subs: [['curtos', 'curtos'], ['longos', 'longos'], ['básicos', 'basicos4'], ['festas', 'festas7'], ['sports', 'jardineiras1']] },
  { nome: 'Saias', h: 'saias', subs: [['curtas', 'curtas1'], ['midis', 'midis1'], ['longas', 'longas1']] },
  { nome: 'Shorts', h: 'shorts', subs: [['shorts saia', 'shorts-saia'], ['básicos', 'basicos2'], ['festas', 'festas4'], ['sports', 'sports4'], ['couro sintético', 'couro-sintetico']] },
  { nome: 'Vestidos', h: 'vestidos', subs: [['curtos', 'curtos2'], ['midis', 'midis2'], ['longos', 'longos2'], ['básicos', 'basicos3'], ['festas', 'festas6']] },
  { nome: 'Sports', h: 'lv-sports', subs: [['croppeds e tops', 'croppeds-e-tops'], ['calças', 'calcas1'], ['macacões', 'macacoes1'], ['shorts', 'shorts1'], ['bags', 'bags']] },
  { nome: 'Beachwear', h: 'beachwear', subs: [['biquínis', 'biquinis'], ['saídas de praia', 'saidas-de-praia'], ['acessórios de praia', 'acessorios-de-praia']] },
  { nome: 'Pijamas', h: 'pijamas', subs: [] },
];

const WHATS = '5511995290000';
const ICONE = {
  menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  busca: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  conta: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  sacola: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  whats: '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.5 3.9 1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>',
};

function adbar(env) {
  const t = 'frete grátis acima de ' + brl(env.FRETE_GRATIS_ACIMA || 599).replace(',00', '');
  const itens = Array(8).fill('<span>' + esc(t) + '</span><span class="dot">.</span>').join('');
  return '<div class="adbar" aria-label="' + esc(t) + '"><div class="adbar-track">' + itens + itens + '</div></div>';
}

function menuDrawer() {
  const itens = MENU.map((m) => {
    if (!m.subs.length) return '<li><a href="/' + m.h + '/">' + esc(m.nome) + '</a></li>';
    return '<li><details><summary>' + esc(m.nome) + '</summary><ul><li><a href="/' + m.h + '/">Ver tudo em ' + esc(m.nome) + '</a></li>' +
      m.subs.map((s) => '<li><a href="/' + m.h + '/' + s[1] + '/">' + esc(s[0]) + '</a></li>').join('') + '</ul></details></li>';
  }).join('');
  return '<div class="drawer" id="drawer" hidden><div class="drawer-bg" data-fechar></div><nav class="drawer-painel" aria-label="Departamentos">' +
    '<button class="drawer-x" data-fechar aria-label="Fechar">✕</button><ul class="drawer-lista">' + itens + '</ul></nav></div>';
}

export function layout(env, o) {
  const titulo = o.tituloCompleto || (o.titulo ? o.titulo + ' | Leticia Vaz Store' : 'Leticia Vaz Store | Moda Feminina');
  const noindex = env.LOJA_NOINDEX === '1' || !!o.noindex;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
${o.descricao ? '<meta name="description" content="' + esc(o.descricao) + '">' : ''}
${noindex ? '<meta name="robots" content="noindex, nofollow">' : ''}
${o.canonical ? '<link rel="canonical" href="' + esc(o.canonical) + '">' : ''}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/static/loja.css?v=5">
<link rel="icon" href="/static/logo.webp">
${o.head || ''}
</head><body>
${noindex ? '<div class="aviso-teste">Loja nova em teste — os pedidos continuam pela loja atual</div>' : ''}
${adbar(env)}
<header class="topo">
  <div class="topo-esq">
    <button class="ico" data-abrir="drawer" aria-label="Menu">${ICONE.menu}</button>
    <form action="/busca" class="busca"><button class="ico" aria-label="Buscar">${ICONE.busca}</button><input name="q" placeholder="Buscar" aria-label="Buscar produtos" value="${esc(o.busca || '')}"></form>
  </div>
  <a class="logo" href="/"><img src="/static/logo.webp" alt="Leticia Vaz Store" width="200" height="45"></a>
  <div class="topo-dir"><span class="feito">Feito no Brasil</span>
    <a class="ico" href="/conta" aria-label="Minha conta">${ICONE.conta}</a>
    <a class="ico sacola" href="/carrinho" aria-label="Sacola">${ICONE.sacola}<span class="badge" id="badge-sacola">0</span></a></div>
</header>
<nav class="nav-desk" aria-label="Departamentos">${MENU.map((m) => '<a href="/' + m.h + '/">' + esc(m.nome) + '</a>').join('')}</nav>
${menuDrawer()}
<main>${o.corpo}</main>
<footer class="rodape">
  <div class="rodape-col"><img src="/static/logo.webp" alt="Leticia Vaz Store" width="160" height="36" class="logo-rodape">
    <p>Fale com a Leticia Vaz Store! Atendimento por e-mail ou WhatsApp para dúvidas sobre pedidos, trocas, devoluções e disponibilidade de produtos. Respondemos em até 24h.</p></div>
  <div class="rodape-col"><h4>Departamentos</h4>${MENU.slice(0, 8).map((m) => '<a href="/' + m.h + '/">' + esc(m.nome) + '</a>').join('')}</div>
  <div class="rodape-col"><h4>Entre em contato</h4><a href="https://wa.me/${WHATS}">WhatsApp (11) 99529-0000</a><a href="mailto:vendas@lvstore.com.br">vendas@lvstore.com.br</a><a href="https://instagram.com/lvstore">@lvstore</a>
    <p class="endereco">Rua Advogado Zeferino Vasconcellos, 483 Galpão 2 Lavapés – Bragança Paulista, SP 12903-010</p></div>
</footer>
<p class="copyright">Nicole Riccio Vaz Ltda · CNPJ 22.766.280/0001-86</p>
<a class="whats" href="https://wa.me/${WHATS}" aria-label="WhatsApp">${ICONE.whats}</a>
<script src="/static/loja.js?v=5" defer></script>
</body></html>`;
}

function img(src, larg) {
  // Nuvemshop gera tamanhos 240/320/480/640 (-L-0) e o grande -1024-1024 (o -1024-0 NAO existe: 403)
  // foto() -> /fotos/... (nosso R2, com copia automatica da Nuvemshop se faltar)
  if (larg >= 1024) return foto(src);
  return foto(String(src || '').replace(/-1024-1024\.(webp|png|jpg|jpeg)$/i, '-' + larg + '-0.$1'));
}

export function precoHtml(p) {
  const par = parcelas(p.preco);
  return '<div class="preco">' + (p.preco_de ? '<s>' + brl(p.preco_de) + '</s> ' : '') + '<b>' + brl(p.preco) + '</b></div>' +
    (par.vezes > 1 ? '<div class="parcelas">' + par.vezes + ' x de ' + brl(par.valor) + ' sem juros</div>' : '');
}

export function card(p) {
  const im = p.imagens[0], im2 = p.imagens[1];
  const desc = p.preco_de ? '<span class="selo">-' + brl(p.preco_de - p.preco).replace('R$', '') + '</span>' : '';
  return '<a class="card" href="/produtos/' + esc(p.handle) + '/">' +
    '<div class="card-foto">' + desc +
    (im ? '<img loading="lazy" src="' + esc(img(im.src, 480)) + '" alt="' + esc(p.nome) + '" width="480" height="720">' : '') +
    (im2 ? '<img loading="lazy" class="foto2" src="' + esc(img(im2.src, 480)) + '" alt="" width="480" height="720">' : '') +
    (!p.disponivel ? '<span class="esgotado">Esgotado</span>' : '') + '</div>' +
    '<div class="card-nome">' + esc(p.nome) + '</div>' + precoHtml(p) + '</a>';
}

export function grade(produtos) {
  if (!produtos.length) return '<p class="vazio">Nenhum produto por aqui ainda.</p>';
  return '<div class="grade">' + produtos.map(card).join('') + '</div>';
}

export function home(env, novidades, blocos) {
  const tiles = blocos.map((b) => '<a class="tile" href="/' + b.h + '/">' +
    (b.foto ? '<img loading="lazy" src="' + esc(img(b.foto, 640)) + '" alt="' + esc(b.nome) + '">' : '') +
    '<span><b>' + esc(b.nome) + '</b><u>Shop now</u></span></a>').join('');
  const slides = BANNERS.map((b, n) => '<picture class="slide"><source media="(max-width: 767px)" srcset="' + esc(foto(b.mobile)) + '">' +
    '<img src="' + esc(foto(b.desktop)) + '" alt="Leticia Vaz Store - destaque ' + (n + 1) + '" width="1920" height="660"' + (n ? ' loading="lazy"' : ' fetchpriority="high"') + '></picture>').join('');
  const dots = BANNERS.map((b, n) => '<button class="dot-b' + (n ? '' : ' on') + '" data-slide="' + n + '" aria-label="Banner ' + (n + 1) + '"></button>').join('');
  const corpo = '<section class="carrossel" aria-label="Destaques"><div class="slides" id="slides">' + slides + '</div>' +
    '<button class="seta seta-e" data-mover="-1" aria-label="Anterior">‹</button><button class="seta seta-d" data-mover="1" aria-label="Próximo">›</button>' +
    '<div class="dots">' + dots + '</div></section>' +
    '<h1 class="sr">Leticia Vaz Store | Moda Feminina</h1>' +
    '<section id="novidades"><h2 class="titulo-sec">New</h2>' + grade(novidades) + '</section>' +
    '<div class="faixa">' + adbar(env).replace('class="adbar"', 'class="adbar faixa-meio"') + '</div>' +
    '<section class="tiles">' + tiles + '</section>';
  const descricao = 'Moda feminina premium: vestidos, blusas, calças, bodies e muito mais. Frete grátis acima de R$599. Compre online com parcelas e primeira compra com 10% OFF.';
  return layout(env, { corpo, descricao, canonical: DOMINIO + '/',
    head: metaOg({ titulo: 'Leticia Vaz Store | Moda Feminina', descricao, url: DOMINIO + '/', imagem: BANNERS[0] && fotoAbs(env, BANNERS[0].desktop) }) + ldHome().map(ldScript).join('') });
}

// Titulo/descricao: os de SEO configurados na Nuvemshop; sem eles, o mesmo padrao automatico da Nuvemshop.
export function seoCategoria(nome, cat, produtos) {
  const precos = produtos.map((p) => Number(p.preco)).filter((x) => x > 0);
  const nomes = produtos.slice(0, 2).map((p) => String(p.nome).toLowerCase());
  return {
    titulo: (cat && cat.seo_titulo) || ('Comprar ' + String(nome).toLowerCase() + ' em Leticia Vaz Store | Moda Feminina'),
    descricao: (cat && cat.seo_descricao) || ('Compre online ' + String(nome).toLowerCase() + (precos.length ? ' por ' + brl(Math.min(...precos)) : '') + '.' +
      (nomes.length ? ' Temos ' + nomes.join(', ') + ' e mais.' : '') + ' Faça seu pedido e pague-o online.'),
  };
}

// migalha = [[nome, caminho], ...] ate a categoria atual
export function paginaCategoria(env, titulo, produtos, caminho, sub, cat, migalha) {
  const subs = sub && sub.length ? '<div class="subcats">' + sub.map((s) => '<a href="' + esc(s[1]) + '">' + esc(s[0]) + '</a>').join('') + '</div>' : '';
  const mig = migalha && migalha.length ? migalha : [[titulo, caminho]];
  const corpo = '<div class="cab-cat"><nav class="migalha"><a href="/">Início</a>' + mig.map((m, i) => ' / ' + (i < mig.length - 1 ? '<a href="' + esc(m[1]) + '">' + esc(m[0]) + '</a>' : esc(m[0]))).join('') + '</nav><h1>' + esc(titulo) + '</h1>' + subs + '</div>' + grade(produtos);
  const seo = seoCategoria(titulo, cat, produtos);
  const url = DOMINIO + caminho;
  return layout(env, { tituloCompleto: seo.titulo, descricao: seo.descricao, corpo, canonical: url,
    head: metaOg({ titulo: seo.titulo, descricao: seo.descricao, url, imagem: produtos[0] && produtos[0].imagens[0] && fotoAbs(env, produtos[0].imagens[0].src) }) +
      ldScript(migalhas([['Início', '/']].concat(mig))) });
}

// ---------- Paginas institucionais ----------
export function paginaInstitucional(env, pg) {
  const url = DOMINIO + '/' + pg.handle + '/';
  const corpo = '<div class="cab-cat cab-inst"><nav class="migalha"><a href="/">Início</a> / ' + esc(pg.titulo) + '</nav><h1>' + esc(pg.titulo) + '</h1></div>' +
    '<article class="institucional">' + fotosNoHtml(pg.conteudo) + '</article>';
  const descricao = pg.descricao || textoDe(pg.conteudo, 155);
  return layout(env, { titulo: pg.titulo, descricao, corpo, canonical: url, noindex: !!pg.noindex,
    head: metaOg({ titulo: pg.titulo + ' | Leticia Vaz Store', descricao, url }) + ldScript(migalhas([['Início', '/'], [pg.titulo, '/' + pg.handle + '/']])) });
}

export function paginaContato(env) {
  const corpo = '<div class="conta-box conta-larga"><h1>Contato</h1>' +
    '<p>Fale com a Leticia Vaz Store! Atendimento por e-mail ou WhatsApp para dúvidas sobre pedidos, trocas, devoluções e disponibilidade de produtos. Respondemos em até 24h.</p>' +
    '<div class="conta-cards"><div class="cc"><span>WhatsApp</span><a href="https://wa.me/' + WHATS + '">(11) 99529-0000</a></div>' +
    '<div class="cc"><span>E-mail</span><a href="mailto:vendas@lvstore.com.br">vendas@lvstore.com.br</a></div>' +
    '<div class="cc"><span>Instagram</span><a href="https://instagram.com/lvstore">@lvstore</a></div></div>' +
    '<h2>Endereço</h2><p>Rua Advogado Zeferino Vasconcellos, 483 Galpão 2 Lavapés – Bragança Paulista, SP 12903-010</p>' +
    '<p><a href="/trocas-e-devolucoes/">Trocas e devoluções</a> · <a href="/politica-de-privacidade/">Política de privacidade</a></p></div>';
  const descricao = 'Fale com a Leticia Vaz Store por WhatsApp ou e-mail: pedidos, trocas, devoluções e disponibilidade de produtos. Respondemos em até 24h.';
  return layout(env, { tituloCompleto: 'Contato - Leticia Vaz Store | Moda Feminina', descricao, corpo, canonical: DOMINIO + '/contato/',
    head: metaOg({ titulo: 'Contato - Leticia Vaz Store', descricao, url: DOMINIO + '/contato/' }) });
}

export function paginaBusca(env, q, produtos) {
  const corpo = '<div class="cab-cat"><h1>Busca: ' + esc(q) + '</h1><p>' + produtos.length + ' produto(s)</p></div>' + grade(produtos);
  return layout(env, { titulo: 'Busca', corpo, busca: q });
}

export function paginaProduto(env, p) {
  const fotos = p.imagens.map((i, n) => '<img ' + (n ? 'loading="lazy" ' : '') + 'src="' + esc(img(i.src, 1024)) + '" alt="' + esc(p.nome) + ' - foto ' + (n + 1) + '" width="1024" height="1536" data-img-id="' + esc(i.id) + '">').join('');
  // Variacoes por atributo (ex.: Cor / Tamanho), como na loja atual. Grupo com um valor so fica escondido.
  const grupos = p.atributos.map((nome, i) => {
    const vals = [];
    for (const v of p.variantes) { const x = v.valores[i]; if (x != null && vals.indexOf(x) < 0) vals.push(x); }
    return { nome: nome || 'Opção', i, vals };
  });
  const varsJson = p.variantes.map((v) => ({ id: v.id, valores: v.valores, preco: v.preco, de: v.preco_de, cross: v.crossdocking, disp: v.disponivel, img: v.imagem_id }));
  const gruposHtml = grupos.filter((g) => g.vals.length > 1).map((g) => '<div class="grupo"><div class="rot">' + esc(g.nome) + '</div><div class="vars">' +
    g.vals.map((x) => '<button type="button" class="var" data-g="' + g.i + '" data-v="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div></div>').join('');
  const prontaAlguma = p.variantes.some((v) => v.disponivel && v.crossdocking === 0);
  const prazoInfo = prontaAlguma ? 'Pronta entrega nas variações marcadas; as demais são produzidas sob encomenda em 2 dias úteis.' : 'Peça produzida sob encomenda: 2 dias úteis de produção + prazo dos Correios.';
  const textoDesc = textoDe(p.descricao, 0);
  const ld = ldProduto(p, textoDesc, env);
  const corpo = `<div class="produto" data-produto="${esc(p.id)}">
  <div class="galeria">${fotos}</div>
  <div class="info">
    <nav class="migalha"><a href="/">Início</a> / ${esc(p.nome)}</nav>
    <h1>${esc(p.nome)}</h1>
    <div id="preco-prod">${precoHtml(p)}</div>
    ${gruposHtml}
    <script type="application/json" id="vars-json">${JSON.stringify(varsJson).replace(/</g, '\\u003c')}</script>
    <p class="prazo-info" id="prazo-info">${esc(prazoInfo)}</p>
    <button class="btn btn-comprar" id="btn-add" ${p.disponivel ? '' : 'disabled'}>${p.disponivel ? 'Adicionar à sacola' : 'Esgotado'}</button>
    <p class="add-msg" id="add-msg" aria-live="polite"></p>
    <p class="teste-obs">Loja nova em teste: o pagamento ainda não está ligado. Para comprar agora, use <a href="https://www.leticiavazstore.com.br/produtos/${esc(p.handle)}/">a loja atual</a>.</p>
    <form class="frete" id="frete" autocomplete="on">
      <label for="cep">Calcular frete e prazo</label>
      <div class="frete-linha"><input id="cep" name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" maxlength="9"><button class="btn-sec">Calcular</button></div>
      <a class="nao-sei" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener">Não sei meu CEP</a>
      <div id="frete-res" aria-live="polite"></div>
    </form>
    <div class="descricao">${fotosNoHtml(p.descricao || '')}</div>
  </div>
</div>
${ldScript(ld)}${ldScript(migalhas([['Início', '/'], [p.nome, '/produtos/' + p.handle + '/']]))}`;
  const url = DOMINIO + '/produtos/' + p.handle + '/';
  const descricao = p.seo_descricao || textoDe(textoDesc, 155) || ('Compre ' + p.nome + ' na Leticia Vaz Store. Frete grátis acima de R$599.');
  const tituloCompleto = p.seo_titulo || (p.nome + ' | Leticia Vaz Store');
  return layout(env, {
    tituloCompleto, descricao, corpo, canonical: url,
    head: metaOg({ tipo: 'product', titulo: tituloCompleto, descricao, url, imagem: p.imagens[0] && fotoAbs(env, p.imagens[0].src), preco: p.preco }),
  });
}

export function pagina404(env) {
  return layout(env, { titulo: 'Página não encontrada', corpo: '<div class="cab-cat"><h1>Página não encontrada</h1><p><a href="/">Voltar para o início</a></p></div>' });
}

export function paginaSimples(env, titulo, texto) {
  return layout(env, { titulo, corpo: '<div class="cab-cat"><h1>' + esc(titulo) + '</h1><p>' + esc(texto) + '</p></div>' });
}

// ---------- Sacola ----------
export function paginaSacola(env, r, cliente) {
  const linhas = r.itens.map((i) => '<div class="sc-item' + (i.disponivel ? '' : ' sc-off') + '">' +
    (i.imagem ? '<a href="/produtos/' + esc(i.handle) + '/"><img src="' + esc(img(i.imagem, 240)) + '" alt="" width="96" height="144"></a>' : '<span class="sc-semfoto"></span>') +
    '<div class="sc-info"><a href="/produtos/' + esc(i.handle || '') + '/" class="sc-nome">' + esc(i.nome) + '</a>' +
    (i.variante ? '<div class="sc-var">' + esc(i.variante) + '</div>' : '') +
    (i.disponivel ? '<div class="sc-prazo">' + (i.crossdocking === 0 ? 'Pronta entrega' : 'Sob encomenda: ' + i.crossdocking + ' dias úteis de produção') + '</div>' : '<div class="sc-erro">Indisponível (' + esc(i.motivo) + ') — não entra no total</div>') +
    '<div class="sc-acoes">' + (i.disponivel ? '<div class="qtd"><button data-qtd="' + (i.qtd - 1) + '" data-p="' + i.produto_id + '" data-v="' + i.variante_id + '" aria-label="Diminuir"' + (i.qtd <= 1 ? ' disabled' : '') + '>−</button><span>' + i.qtd + '</span><button data-qtd="' + (i.qtd + 1) + '" data-p="' + i.produto_id + '" data-v="' + i.variante_id + '" aria-label="Aumentar">+</button></div>' : '') +
    '<button class="sc-rem" data-remover data-p="' + i.produto_id + '" data-v="' + i.variante_id + '">Remover</button></div></div>' +
    '<div class="sc-preco">' + (i.disponivel ? (i.preco_de ? '<s>' + brl(i.preco_de * i.qtd) + '</s>' : '') + '<b>' + brl(i.subtotal) + '</b>' : '') + '</div></div>').join('');
  const barra = r.falta_frete_gratis > 0
    ? '<div class="sc-gratis"><p>Faltam <b>' + brl(r.falta_frete_gratis) + '</b> para o frete grátis</p><div class="barra"><span style="width:' + Math.min(100, Math.round(r.subtotal / r.frete_gratis_acima * 100)) + '%"></span></div></div>'
    : '<div class="sc-gratis"><p><b>Você ganhou frete grátis</b> (na opção mais barata)</p><div class="barra"><span style="width:100%"></span></div></div>';
  const corpo = !r.itens.length
    ? '<div class="cab-cat"><h1>Sacola</h1><p>Sua sacola está vazia.</p><p><a class="btn btn-auto" href="/">Ver novidades</a></p></div>'
    : '<div class="pg-sacola"><div class="sc-lista"><h1>Sacola</h1>' + (cliente ? '<p class="sc-ola">Olá, ' + esc(String(cliente.cliente.nome || '').split(' ')[0]) + '!</p>' : '') + linhas + '</div>' +
      '<aside class="sc-resumo">' + barra +
      '<div class="sc-linha"><span>Subtotal</span><b>' + brl(r.subtotal) + '</b></div>' +
      '<form class="frete" id="frete-sacola"><label for="cep">Calcular frete e prazo</label><div class="frete-linha"><input id="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" maxlength="9"><button class="btn-sec">Calcular</button></div><div id="frete-res" aria-live="polite"></div></form>' +
      (r.qtd_total ? '<a class="btn" href="/finalizar/">Finalizar compra</a>' : '<button class="btn" disabled>Finalizar compra</button>') +
      (env.LOJA_NOINDEX === '1' ? '<p class="teste-obs">Loja em teste: o pagamento (Appmax) ainda está sendo ligado e nada é cobrado. Para comprar agora, use <a href="https://www.leticiavazstore.com.br/">a loja atual</a>.</p>' : '') +
      (cliente ? '' : '<p class="sc-entrar"><a href="/conta/">Entre com seu CPF</a> para acompanhar seus pedidos e pontos do LV Club.</p>') +
      '<a class="sc-continuar" href="/">Continuar comprando</a></aside></div>';
  return layout(env, { titulo: 'Sacola', corpo, sacola: true });
}

// ---------- Conta ----------
export function paginaEntrar(env, msg) {
  const corpo = '<div class="conta-box"><h1>Minha conta</h1>' +
    (msg ? '<p class="conta-msg">' + esc(msg) + '</p>' : '') +
    '<p>Entre com o seu CPF. Enviamos um link de acesso para o seu e-mail — não precisa de senha.</p>' +
    '<form id="form-entrar" class="conta-form"><label for="cpf">CPF</label><input id="cpf" name="cpf" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00" maxlength="14" required>' +
    '<button class="btn">Receber link de acesso</button></form>' +
    '<form id="form-cadastro" class="conta-form" hidden><p class="conta-msg">Ainda não temos cadastro com esse CPF. Complete os dados abaixo: enviamos um link para confirmar seu e-mail.</p>' +
    '<label for="c-nome">Nome completo</label><input id="c-nome" autocomplete="name" required maxlength="120">' +
    '<label for="c-email">E-mail</label><input id="c-email" type="email" autocomplete="email" required maxlength="160">' +
    '<label for="c-cel">Celular (WhatsApp)</label><input id="c-cel" inputmode="tel" autocomplete="tel" placeholder="(11) 90000-0000" required maxlength="15">' +
    '<button class="btn">Criar minha conta</button></form>' +
    '<div id="conta-res" aria-live="polite"></div>' +
    '<p class="teste-obs">É a mesma conta do LV Club: seus pontos e pedidos ficam juntos.</p></div>';
  return layout(env, { titulo: 'Minha conta', corpo });
}

const STATUS = { open: 'Em andamento', closed: 'Concluído', cancelled: 'Cancelado' };
const PAGTO = { paid: 'Pago', pending: 'Aguardando pagamento', refunded: 'Reembolsado', partially_refunded: 'Reembolso parcial', voided: 'Cancelado', authorized: 'Autorizado', abandoned: 'Abandonado' };
export function paginaConta(env, c) {
  const cl = c.cliente;
  const peds = (c.pedidos || []).map((p) => '<div class="ped"><div><b>' + esc(p.data.split('-').reverse().join('/')) + '</b> · ' + esc(PAGTO[p.pagamento] || p.pagamento || '') +
    (p.status && STATUS[p.status] ? ' · ' + esc(STATUS[p.status]) : '') + '<div class="ped-itens">' + p.itens.map((i) => esc(i.qtd + 'x ' + i.nome)).join(', ') + '</div></div><b>' + brl(p.total) + '</b></div>').join('');
  const corpo = '<div class="conta-box conta-larga"><h1>Olá, ' + esc(String(cl.nome || '').split(' ')[0] || 'cliente') + '!</h1>' +
    '<div class="conta-cards"><div class="cc"><span>Pontos LV Club</span><b>' + Number(cl.pontos || 0).toLocaleString('pt-BR') + '</b><a href="https://www.leticiavazstore.com.br/lv-club/">Ver prêmios</a></div>' +
    '<div class="cc"><span>Seus dados</span><div>' + esc(cl.nome || '') + '</div><div>CPF ' + esc(c.cpf_mascarado || '') + '</div><div>' + esc(cl.email || '') + '</div><div>' + esc(cl.celular || '') + '</div></div></div>' +
    '<h2>Meus endereços</h2><div id="lista-end">' + listaEnderecos(c.enderecos || []) + '</div>' +
    '<button class="btn-sec" id="btn-novo-end" type="button">+ Adicionar endereço</button>' + formEndereco(cl.nome) +
    (c.pedidos_loja && c.pedidos_loja.length ? '<h2>Pedidos nesta loja</h2>' + c.pedidos_loja.map((p) => '<a class="ped ped-link" href="/pedido/' + esc(p.numero) + '/"><div><b>' + esc(p.numero) + '</b> · ' +
      esc(String(p.criado_em || '').slice(0, 10).split('-').reverse().join('/')) + ' · ' + esc(STATUS_PEDIDO[p.status] || p.status) +
      '<div class="ped-itens">' + p.itens.map((i) => esc(i.qtd + 'x ' + i.nome)).join(', ') + '</div></div><b>' + brl(p.total) + '</b></a>').join('') : '') +
    '<h2>Meus pedidos</h2>' + (peds || '<p>Nenhum pedido encontrado com o seu e-mail ainda.</p>') +
    '<button class="btn-sec sair" id="btn-sair">Sair desta conta</button></div>';
  return layout(env, { titulo: 'Minha conta', corpo });
}

export function listaEnderecos(lista) {
  if (!lista.length) return '<p class="end-vazio">Nenhum endereço salvo ainda.</p>';
  return lista.map((e) => '<div class="end' + (e.principal ? ' end-principal' : '') + '" data-end=\'' + esc(JSON.stringify(e)) + '\'>' +
    '<div><b>' + esc(e.destinatario) + '</b>' + (e.principal ? ' <span class="tag">Principal</span>' : '') +
    '<div>' + esc(e.rua + ', ' + e.numero + (e.complemento ? ' - ' + e.complemento : '')) + '</div>' +
    '<div>' + esc(e.bairro + ' · ' + e.cidade + '/' + e.uf) + ' · CEP ' + esc(e.cep.slice(0, 5) + '-' + e.cep.slice(5)) + '</div></div>' +
    '<div class="end-acoes"><button type="button" data-end-editar>Editar</button>' + (e.principal ? '' : '<button type="button" data-end-principal="' + e.id + '">Tornar principal</button>') +
    '<button type="button" data-end-remover="' + e.id + '">Remover</button></div></div>').join('');
}

function formEndereco(nome) {
  const uf = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
  return '<form id="form-end" class="conta-form form-end" hidden><input type="hidden" id="e-id">' +
    '<label for="e-cep">CEP</label><div class="frete-linha"><input id="e-cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" maxlength="9" required><button type="button" class="btn-sec" id="e-buscar">Buscar</button></div>' +
    '<a class="nao-sei" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener">Não sei meu CEP</a>' +
    '<label for="e-rua">Rua</label><input id="e-rua" autocomplete="address-line1" required maxlength="160">' +
    '<div class="duas"><div><label for="e-numero">Número</label><input id="e-numero" required maxlength="20"></div><div><label for="e-comp">Complemento</label><input id="e-comp" maxlength="80" placeholder="Apto, bloco…"></div></div>' +
    '<label for="e-bairro">Bairro</label><input id="e-bairro" required maxlength="80">' +
    '<div class="duas"><div><label for="e-cidade">Cidade</label><input id="e-cidade" autocomplete="address-level2" required maxlength="80"></div><div><label for="e-uf">Estado</label><select id="e-uf" required><option value=""></option>' + uf.map((u) => '<option>' + u + '</option>').join('') + '</select></div></div>' +
    '<label for="e-dest">Quem vai receber</label><input id="e-dest" autocomplete="name" required maxlength="120" value="' + esc(nome || '') + '">' +
    '<label class="chk"><input type="checkbox" id="e-principal"> Usar como endereço principal</label>' +
    '<div class="duas"><button class="btn">Salvar endereço</button><button type="button" class="btn-sec" id="e-cancelar">Cancelar</button></div>' +
    '<div id="end-res" aria-live="polite"></div></form>';
}

// ---------- Finalizar compra ----------
function linhaItem(i) {
  return '<div class="fz-item">' + (i.imagem ? '<img src="' + esc(img(i.imagem, 240)) + '" alt="" width="56" height="84">' : '<span class="sc-semfoto"></span>') +
    '<div><div class="sc-nome">' + esc(i.nome) + '</div>' + (i.variante ? '<div class="sc-var">' + esc(i.variante) + '</div>' : '') +
    '<div class="sc-var">' + i.qtd + ' × ' + brl(i.valor) + '</div></div><b>' + brl(i.subtotal) + '</b></div>';
}

function enderecoTexto(e) {
  return esc(e.rua + ', ' + e.numero + (e.complemento ? ' - ' + e.complemento : '')) + '<br>' +
    esc(e.bairro + ' · ' + e.cidade + '/' + e.uf) + ' · CEP ' + esc(String(e.cep).slice(0, 5) + '-' + String(e.cep).slice(5));
}

// s = resumo da sacola; ends = enderecos salvos; cl = cliente logada
export function paginaFinalizar(env, s, ends, cl) {
  const disp = s.itens.filter((i) => i.disponivel);
  const problema = disp.length !== s.itens.length;
  const principal = ends.find((e) => e.principal) || ends[0];
  const lista = ends.map((e) => '<label class="fz-end"><input type="radio" name="fz-end" value="' + e.id + '"' + (principal && e.id === principal.id ? ' checked' : '') + '>' +
    '<span><b>' + esc(e.destinatario) + '</b><br>' + enderecoTexto(e) + '</span></label>').join('');
  const corpo = '<div class="pg-sacola pg-finalizar"><div class="sc-lista"><h1>Finalizar compra</h1>' +
    '<p class="sc-ola">Comprando como <b>' + esc(cl.cliente.nome || '') + '</b> · ' + esc(cl.cliente.email || '') + '</p>' +
    (problema ? '<p class="fr-erro">Tem item esgotado ou fora da loja na sua sacola. <a href="/carrinho/">Volte à sacola</a> e remova para continuar.</p>' : '') +
    '<h2 class="fz-tit">1. Endereço de entrega</h2>' +
    (lista ? '<div id="fz-ends">' + lista + '</div>' : '<p class="end-vazio">Você ainda não tem endereço salvo. Adicione abaixo.</p>') +
    '<div id="lista-end" hidden></div>' +
    '<button class="btn-sec" id="btn-novo-end" type="button">+ Novo endereço</button>' + formEndereco(cl.cliente.nome) +
    '<h2 class="fz-tit">2. Forma de entrega</h2><div id="fz-frete" aria-live="polite">' + (lista ? '<p class="fr-nota">Calculando o frete…</p>' : '<p class="fr-nota">Escolha um endereço para ver as opções.</p>') + '</div>' +
    '</div><aside class="sc-resumo" id="fz-resumo" data-subtotal="' + s.subtotal + '"><h2 class="fz-tit">Resumo</h2>' + disp.map((i) => linhaItem(Object.assign({}, i, { valor: i.preco }))).join('') +
    '<div class="sc-linha"><span>Subtotal</span><b>' + brl(s.subtotal) + '</b></div>' +
    '<div class="sc-linha"><span>Frete</span><b id="fz-frete-valor">—</b></div>' +
    '<div class="sc-linha fz-total"><span>Total</span><b id="fz-total">' + brl(s.subtotal) + '</b></div>' +
    '<button class="btn" id="fz-ir" type="button" disabled>Continuar para o pagamento</button><div id="fz-res" aria-live="polite"></div>' +
    (env.LOJA_NOINDEX === '1' ? '<p class="teste-obs">Loja em teste: o pedido fica registrado, mas nada é cobrado nem enviado enquanto o pagamento (Appmax) não estiver ligado.</p>' : '') +
    '<a class="sc-continuar" href="/carrinho/">Voltar para a sacola</a></aside></div>';
  return layout(env, { titulo: 'Finalizar compra', corpo, sacola: true });
}

export function paginaPedido(env, p) {
  const e = p.endereco, f = p.frete;
  const aguardando = p.status === 'aguardando_pagamento';
  const corpo = '<div class="conta-box conta-larga pg-pedido"><h1>Pedido ' + esc(p.numero) + '</h1>' +
    '<p class="ped-status ped-' + esc(p.status) + '">' + esc(STATUS_PEDIDO[p.status] || p.status) + '</p>' +
    (aguardando ? '<div class="fz-aviso"><b>Pagamento</b><p>' + (env.LOJA_NOINDEX === '1'
      ? 'A loja está em teste e o pagamento (Pix e cartão pela Appmax) ainda está sendo ligado. Este pedido ficou registrado, mas não é cobrado nem enviado. Para comprar agora, use <a href="https://www.leticiavazstore.com.br/">a loja atual</a>.'
      : 'Estamos preparando o pagamento deste pedido.') + '</p></div>' : '') +
    (p.status === 'pago' ? '<div class="fz-aviso"><b>Pagamento confirmado!</b><p>Seu pedido entrou em produção/separação. Você recebe o código de rastreio no WhatsApp e no e-mail.</p></div>' : '') +
    '<h2>Itens</h2>' + p.itens.map(linhaItem).join('') +
    '<div class="sc-linha"><span>Subtotal</span><b>' + brl(p.subtotal) + '</b></div>' +
    '<div class="sc-linha"><span>Frete (' + esc(f.servico) + ')</span><b>' + (p.frete_valor ? brl(p.frete_valor) : 'Grátis') + '</b></div>' +
    '<div class="sc-linha fz-total"><span>Total</span><b>' + brl(p.total) + '</b></div>' +
    '<h2>Entrega</h2><p><b>' + esc(e.destinatario) + '</b><br>' + enderecoTexto(e) + '</p>' +
    '<p>Correios ' + esc(f.servico) + ' · chega até <b>' + esc(f.chega_ate_texto || '') + '</b> (' + Number(f.dias_uteis || 0) + ' dias úteis' + (f.dias_producao ? ', com ' + f.dias_producao + ' de produção' : '') + ')</p>' +
    '<p><a href="/conta/">Ver minha conta</a> · <a href="/">Continuar comprando</a></p></div>';
  return layout(env, { titulo: 'Pedido ' + p.numero, corpo });
}
