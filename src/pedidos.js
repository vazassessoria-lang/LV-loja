// Pedidos da loja propria (09/12/2026).
// Fluxo: sacola -> /finalizar/ (endereco salvo + frete) -> pedido "aguardando_pagamento" ->
// pago (hoje so pela rota de admin; depois pelo aviso da Appmax) -> pedido de venda no Bling Nicole.
// Tudo que vale dinheiro e' recalculado aqui no servidor: preco do catalogo, frete dos Correios,
// frete gratis. O navegador so escolhe o endereco e o servico (PAC/SEDEX).
import { resumo } from './sacola.js';
import { cotarFrete } from './frete.js';
import { listar as listarEnderecos } from './enderecos.js';
import { painelPost } from './catalogo.js';

export const STATUS_PEDIDO = { aguardando_pagamento: 'Aguardando pagamento', pago: 'Pago', cancelado: 'Cancelado' };

export async function garantirSchemaPedidos(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS pedidos (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero TEXT UNIQUE, cpf TEXT NOT NULL, sacola_id TEXT,
    cliente_json TEXT, itens_json TEXT, endereco_json TEXT, frete_json TEXT,
    subtotal REAL, frete_valor REAL, desconto REAL DEFAULT 0, total REAL,
    status TEXT DEFAULT 'aguardando_pagamento', pagamento_json TEXT, pago_em TEXT,
    bling_id INTEGER, bling_numero TEXT, bling_erro TEXT,
    criado_em TEXT DEFAULT (datetime('now')), atualizado_em TEXT DEFAULT (datetime('now')))`).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_pedidos_cpf ON pedidos(cpf)').run();
}

const r2 = (v) => Math.round(Number(v || 0) * 100) / 100;
// Data/hora de Brasilia "AAAA-MM-DD HH:MM:SS" (Worker roda em UTC).
export function agoraBrt(agoraMs) {
  return new Date((agoraMs || Date.now()) - 3 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
}

// Monta (sem gravar) o pedido a partir da sacola + endereco + servico. Usado na tela e na criacao.
export async function montarPedido(env, sacolaId, cpf, enderecoId, servico) {
  const sac = await resumo(env, sacolaId, env.FRETE_GRATIS_ACIMA);
  const itens = sac.itens.filter((i) => i.disponivel);
  if (!itens.length) return { ok: false, erro: 'Sua sacola está vazia.' };
  if (itens.length !== sac.itens.length) return { ok: false, erro: 'Tem item esgotado ou fora da loja na sacola. Remova para continuar.' };
  const semSku = itens.find((i) => !i.sku);
  if (semSku) return { ok: false, erro: 'O produto "' + semSku.nome + '" está sem código. Fale com a gente pelo WhatsApp.' };
  const ends = await listarEnderecos(env, cpf);
  const end = ends.find((e) => String(e.id) === String(enderecoId));
  if (!end) return { ok: false, erro: 'Escolha um endereço de entrega.' };
  const cot = await cotarFrete(env, end.cep, itens.map((i) => ({ peso_g: i.peso_g, qtd: i.qtd, crossdocking: i.crossdocking })), sac.subtotal);
  if (!cot.ok) return { ok: false, erro: cot.erro };
  const op = servico ? cot.opcoes.find((o) => o.servico === servico) : cot.opcoes[0];
  if (!op) return { ok: false, erro: 'Escolha a forma de entrega.', opcoes: cot.opcoes };
  const frete = { servico: op.servico, valor: r2(op.preco), preco_correios: op.preco_correios, gratis: op.gratis, peso_g: cot.peso_g,
    dias_producao: op.dias_producao, dias_correios: op.dias_correios, dias_uteis: op.dias_uteis_total, chega_ate: op.chega_ate, chega_ate_texto: op.chega_ate_texto };
  return {
    ok: true, opcoes: cot.opcoes, endereco: end, frete,
    itens: itens.map((i) => ({ produto_id: i.produto_id, variante_id: i.variante_id, sku: i.sku, nome: i.nome, variante: i.variante, imagem: i.imagem, handle: i.handle, qtd: i.qtd, valor: r2(i.preco), subtotal: r2(i.subtotal) })),
    subtotal: r2(sac.subtotal), frete_valor: frete.valor, desconto: 0, total: r2(sac.subtotal + frete.valor),
  };
}

// Cria o pedido. Uma sacola tem no maximo UM pedido aguardando pagamento: se a cliente voltar e
// finalizar de novo, o mesmo pedido e' atualizado (nada de pedido repetido).
export async function criarPedido(env, sacolaId, cliente, enderecoId, servico) {
  await garantirSchemaPedidos(env);
  const m = await montarPedido(env, sacolaId, cliente.cpf, enderecoId, servico);
  if (!m.ok) return m;
  const cli = JSON.stringify({ cpf: cliente.cpf, nome: cliente.nome || '', email: cliente.email || '', celular: cliente.celular || '' });
  const campos = [cli, JSON.stringify(m.itens), JSON.stringify(m.endereco), JSON.stringify(m.frete), m.subtotal, m.frete_valor, m.desconto, m.total];
  const aberto = await env.DB.prepare("SELECT id, numero FROM pedidos WHERE sacola_id = ? AND cpf = ? AND status = 'aguardando_pagamento' ORDER BY id DESC LIMIT 1").bind(sacolaId, cliente.cpf).first();
  if (aberto) {
    await env.DB.prepare("UPDATE pedidos SET cliente_json=?, itens_json=?, endereco_json=?, frete_json=?, subtotal=?, frete_valor=?, desconto=?, total=?, atualizado_em=datetime('now') WHERE id=?")
      .bind(...campos, aberto.id).run();
    return { ok: true, numero: aberto.numero, atualizado: true, total: m.total };
  }
  const ins = await env.DB.prepare('INSERT INTO pedidos (cpf, sacola_id, cliente_json, itens_json, endereco_json, frete_json, subtotal, frete_valor, desconto, total) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id')
    .bind(cliente.cpf, sacolaId, ...campos).first();
  const numero = 'LV' + (100000 + Number(ins.id));
  await env.DB.prepare('UPDATE pedidos SET numero = ? WHERE id = ?').bind(numero, ins.id).run();
  return { ok: true, numero, total: m.total };
}

function abrir(row) {
  if (!row) return null;
  const j = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (_) { return d; } };
  return Object.assign({}, row, { cliente: j(row.cliente_json, {}), itens: j(row.itens_json, []), endereco: j(row.endereco_json, {}), frete: j(row.frete_json, {}), pagamento: j(row.pagamento_json, null) });
}

export async function pedidoPorNumero(env, numero) {
  await garantirSchemaPedidos(env);
  return abrir(await env.DB.prepare('SELECT * FROM pedidos WHERE numero = ?').bind(String(numero || '').toUpperCase()).first());
}

export async function pedidosDaCliente(env, cpf, limite) {
  await garantirSchemaPedidos(env);
  const r = await env.DB.prepare("SELECT * FROM pedidos WHERE cpf = ? AND status != 'cancelado' ORDER BY id DESC LIMIT ?").bind(cpf, limite || 20).all();
  return (r.results || []).map(abrir);
}

// O que vai pro painel -> Bling Nicole (formato de /api/loja/pedido-bling).
export function paraBling(p) {
  return {
    numero: p.numero, data: p.pago_em || agoraBrt(), cliente: p.cliente,
    endereco: p.endereco, itens: p.itens.map((i) => ({ sku: i.sku, nome: i.nome + (i.variante ? ' ' + i.variante : ''), qtd: i.qtd, valor: i.valor })),
    frete: { servico: p.frete.servico, valor: p.frete_valor, peso_g: p.frete.peso_g, dias_uteis: p.frete.dias_uteis },
    desconto: p.desconto || 0, total: p.total, pagamento: p.pagamento,
  };
}

export async function enviarBling(env, numero, simular) {
  const p = await pedidoPorNumero(env, numero);
  if (!p) return { ok: false, erro: 'pedido não encontrado' };
  if (!simular && p.status !== 'pago') return { ok: false, erro: 'só vai pro Bling depois de pago (status: ' + p.status + ')' };
  if (!simular && p.bling_id) return { ok: true, ja_enviado: true, bling: { id: p.bling_id, numero: p.bling_numero } };
  const r = await painelPost(env, '/api/loja/pedido-bling', { pedido: paraBling(p), simular: !!simular });
  if (simular) return r;
  if (r.ok && r.bling && r.bling.id) {
    await env.DB.prepare("UPDATE pedidos SET bling_id=?, bling_numero=?, bling_erro=NULL, atualizado_em=datetime('now') WHERE id=?").bind(r.bling.id, String(r.bling.numero || ''), p.id).run();
  } else {
    await env.DB.prepare("UPDATE pedidos SET bling_erro=?, atualizado_em=datetime('now') WHERE id=?").bind(String(r.erro || r.error || ('HTTP ' + r.status)).slice(0, 500), p.id).run();
  }
  return r;
}

// Marca como pago e manda pro Bling. Hoje: rota de admin. Depois: aviso (webhook) da Appmax.
export async function marcarPago(env, numero, pagamento) {
  const p = await pedidoPorNumero(env, numero);
  if (!p) return { ok: false, erro: 'pedido não encontrado' };
  if (p.status === 'cancelado') return { ok: false, erro: 'pedido cancelado' };
  if (p.status !== 'pago') {
    const pg = { forma: String((pagamento && pagamento.forma) || '').toLowerCase(), parcelas: Number((pagamento && pagamento.parcelas) || 1), transacao: String((pagamento && pagamento.transacao) || '').slice(0, 80) };
    await env.DB.prepare("UPDATE pedidos SET status='pago', pagamento_json=?, pago_em=?, atualizado_em=datetime('now') WHERE id=? AND status='aguardando_pagamento'")
      .bind(JSON.stringify(pg), agoraBrt(), p.id).run();
    // sacola paga: esvazia (a cliente nao paga de novo sem querer)
    if (p.sacola_id) await env.DB.prepare("UPDATE sacolas SET itens='[]', atualizado_em=datetime('now') WHERE id=?").bind(p.sacola_id).run();
  }
  const b = await enviarBling(env, numero, false);
  return { ok: true, numero, bling: b };
}

export async function cancelarPedido(env, numero) {
  const p = await pedidoPorNumero(env, numero);
  if (!p) return { ok: false, erro: 'pedido não encontrado' };
  if (p.status === 'pago') return { ok: false, erro: 'pedido pago: cancelar no Bling/Appmax (estorno)' };
  await env.DB.prepare("UPDATE pedidos SET status='cancelado', atualizado_em=datetime('now') WHERE id=?").bind(p.id).run();
  return { ok: true };
}
