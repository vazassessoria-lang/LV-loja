// Finalizar compra -> pedido -> pago -> Bling (painel falso). Rodar: node --no-warnings tests/pedidos.test.mjs
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { garantirSchema, normalizarProduto } from '../src/catalogo.js';
import { d1Falso } from './d1_falso.mjs';
import { paraBling, agoraBrt } from '../src/pedidos.js';

const CPF = '11144477735'; // CPF de teste (nunca de cliente real)
const painel = { tokens: { ab12: CPF }, bling: [], blingFalha: false };
const PAINEL = { async fetch(rq) {
  const u = new URL(rq.url); const b = rq.method === 'POST' ? await rq.json() : null;
  const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st });
  if (u.pathname === '/api/loja/frete') return J({ ok: true, opcoes: [{ servico: 'PAC', preco: 20.5, prazo_dias_uteis: 6 }, { servico: 'SEDEX', preco: 41.9, prazo_dias_uteis: 2 }] });
  if (u.pathname === '/api/loja/conta/confirmar') { const c = painel.tokens[b.token]; return c ? J({ ok: true, device: 'dev' + c }) : J({ ok: false, error: 'Link inválido.' }, 400); }
  if (u.pathname === '/api/loja/conta/dados') {
    const cpf = String(b.device || '').replace('dev', '');
    if (cpf !== CPF && cpf !== '52998224725') return J({ ok: false, error: 'sessao_invalida' }, 401);
    return J({ ok: true, cliente: { cpf, nome: cpf === CPF ? 'Teste Cliente' : 'Outra Pessoa', email: 't@x.com', celular: '11999990000', pontos: 0 }, pedidos: [] });
  }
  if (u.pathname === '/api/loja/pedido-bling') {
    painel.bling.push(b);
    if (b.simular) return J({ ok: true, simulado: true, pedido: { numeroLoja: b.pedido.numero } });
    if (painel.blingFalha) return J({ ok: false, erro: 'Bling recusou o pedido: HTTP 400' }, 502);
    return J({ ok: true, bling: { id: 777, numero: '9001' } });
  }
  return J({ ok: false }, 404);
} };
const env = { DB: d1Falso(), PAINEL, DASHBOARD_URL: 'https://painel', LOJA_NOINDEX: '1', FRETE_GRATIS_ACIMA: '599' };
await garantirSchema(env);
const n = normalizarProduto({
  id: 9, handle: { pt: 'blusa-x' }, name: { pt: 'Blusa X' }, attributes: [{ pt: 'Cor' }, { pt: 'Tamanho' }], images: [{ id: 1, src: 'https://acdn/b-1024-1024.jpg', position: 1 }], categories: [],
  variants: [
    { id: 1, sku: 'BX-PRETO-P', price: '149.99', stock_management: false, weight: '0.4', values: [{ pt: 'Preto' }, { pt: 'P' }], bling_crossdocking: 0 },
    { id: 2, sku: 'BX-PRETO-M', price: '149.99', stock_management: true, stock: 1, weight: '0.4', values: [{ pt: 'Preto' }, { pt: 'M' }], bling_crossdocking: 2 },
  ],
});
env.DB._db.prepare(`INSERT INTO produtos (id, handle, nome, preco, imagens, categorias, variantes, atributos, disponivel, crossdocking, ativo)
  VALUES (9,'blusa-x','Blusa X',149.99,?, '[]', ?, ?, 1, 0, 1)`).run(JSON.stringify(n.imagens), JSON.stringify(n.variantes), JSON.stringify(n.atributos));

let jar = {};
const req = async (p, opt) => {
  opt = opt || {}; const h = Object.assign({}, opt.headers || {});
  const ck = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); if (ck) h.cookie = ck;
  if (opt.body) h['content-type'] = 'application/json';
  const r = await worker.fetch(new Request('https://lv-loja.vazassessoria.workers.dev' + p, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, redirect: 'manual' }), env, {});
  for (const sc of r.headers.getSetCookie()) { const [kv] = sc.split(';'); const [k, v] = kv.split('='); if (v) jar[k] = v; else delete jar[k]; }
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (_) {}
  return { st: r.status, t, j, h: r.headers };
};
const KEY = { 'X-Scheduler-Key': 'lvprod-9Mn4Vy3Q' };

// sacola com 1 pronta entrega + 1 sob encomenda
await req('/api/sacola', { method: 'POST', body: { acao: 'adicionar', produto_id: 9, variante_id: 1, qtd: 2 } });
await req('/api/sacola', { method: 'POST', body: { acao: 'adicionar', produto_id: 9, variante_id: 2 } });
let r = await req('/carrinho/'); assert.match(r.t, /href="\/finalizar\/">Finalizar compra/);
// sem login: vai pra conta e volta pro checkout depois do link
r = await req('/finalizar/'); assert.equal(r.st, 302); assert.equal(r.h.get('location'), '/conta/'); assert.equal(jar.lv_voltar, 'finalizar');
r = await req('/api/pedido', { method: 'POST', body: { endereco_id: 1, servico: 'PAC' } }); assert.equal(r.st, 401);
r = await req('/conta/entrar/?token=ab12'); assert.equal(r.st, 302); assert.equal(r.h.get('location'), '/finalizar/');
assert.equal(jar.lv_conta, 'dev' + CPF); assert.equal(jar.lv_voltar, undefined, 'cookie de volta apagado');
// sem endereco: a tela abre o formulario
r = await req('/finalizar/'); assert.equal(r.st, 200); assert.equal(r.h.get('cache-control'), 'private, no-store');
assert.match(r.t, /Finalizar compra/); assert.match(r.t, /Você ainda não tem endereço salvo/); assert.match(r.t, /id="form-end"/); assert.match(r.t, /R\$449,97/); assert.match(r.t, /2 × R\$149,99/); assert.doesNotMatch(r.t, /R\$0,00/);
r = await req('/api/conta/enderecos', { method: 'POST', body: { cep: '12903-010', rua: 'Rua A', numero: '10', bairro: 'Lavapés', cidade: 'Bragança Paulista', uf: 'SP', destinatario: 'Teste Cliente' } });
const endId = r.j.enderecos[0].id;
r = await req('/finalizar/'); assert.match(r.t, /name="fz-end" value="\d+" checked/); assert.match(r.t, /Rua A, 10/);
// frete do endereco escolhido
r = await req('/api/finalizar/frete?endereco=' + endId);
assert.equal(r.j.ok, true); assert.deepEqual(r.j.opcoes.map((o) => [o.servico, o.preco, o.dias_producao]), [['PAC', 20.5, 2], ['SEDEX', 41.9, 2]]);
r = await req('/api/finalizar/frete?endereco=99999'); assert.equal(r.st, 400); assert.match(r.j.erro, /endereço/);
// servico inventado / endereco de outra pessoa: recusa
r = await req('/api/pedido', { method: 'POST', body: { endereco_id: endId, servico: 'JATINHO' } }); assert.equal(r.st, 400);
// cria o pedido: precos e frete recalculados no servidor
r = await req('/api/pedido', { method: 'POST', body: { endereco_id: endId, servico: 'SEDEX', total: 1, preco: 1 } });
assert.equal(r.j.ok, true); assert.equal(r.j.numero, 'LV100001'); assert.equal(r.j.total, 491.87); assert.equal(r.j.url, '/pedido/LV100001/');
// finalizou de novo (mudou pra PAC): mesmo pedido, atualizado
r = await req('/api/pedido', { method: 'POST', body: { endereco_id: endId, servico: 'PAC' } });
assert.equal(r.j.numero, 'LV100001'); assert.equal(r.j.total, 470.47);
assert.equal(env.DB._db.prepare('SELECT COUNT(*) n FROM pedidos').get().n, 1);
r = await req('/pedido/LV100001/'); assert.equal(r.st, 200); assert.match(r.t, /Aguardando pagamento/); assert.match(r.t, /não é cobrado nem enviado/); assert.match(r.t, /R\$470,47/);
r = await req('/conta/'); assert.match(r.t, /Pedidos nesta loja/); assert.match(r.t, /href="\/pedido\/LV100001\/"/);
// outra cliente nao ve o pedido; sem login pede o CPF
const meu = jar; jar = { lv_conta: 'dev52998224725' };
r = await req('/pedido/LV100001/'); assert.equal(r.st, 404);
jar = {}; r = await req('/pedido/LV100001/'); assert.match(r.t, /form-entrar/);
jar = meu;
// admin: sem chave nao mexe; nao vai pro Bling antes de pago
r = await req('/api/admin/pedido', { method: 'POST', body: { acao: 'pago', numero: 'LV100001' } }); assert.equal(r.st, 401);
r = await req('/api/admin/pedido', { method: 'POST', headers: KEY, body: { acao: 'bling', numero: 'LV100001', simular: false } });
assert.equal(r.st, 400); assert.match(r.j.erro, /depois de pago/); assert.equal(painel.bling.length, 0);
r = await req('/api/admin/pedido', { method: 'POST', headers: KEY, body: { acao: 'bling', numero: 'LV100001' } });
assert.equal(r.j.simulado, true); assert.equal(painel.bling[0].simular, true, 'sem simular:false e simulacao');
// pago -> Bling (com erro primeiro: fica anotado e da pra reenviar)
painel.blingFalha = true;
r = await req('/api/admin/pedido', { method: 'POST', headers: KEY, body: { acao: 'pago', numero: 'LV100001', pagamento: { forma: 'PIX', transacao: 'T123' } } });
assert.equal(r.j.ok, true); assert.equal(r.j.bling.ok, false);
let row = env.DB._db.prepare('SELECT * FROM pedidos').get();
assert.equal(row.status, 'pago'); assert.match(row.bling_erro, /recusou/); assert.equal(row.bling_id, null);
const enviado = painel.bling.at(-1);
assert.equal(enviado.simular, false);
assert.deepEqual(enviado.pedido.itens, [{ sku: 'BX-PRETO-P', nome: 'Blusa X Preto · P', qtd: 2, valor: 149.99 }, { sku: 'BX-PRETO-M', nome: 'Blusa X Preto · M', qtd: 1, valor: 149.99 }]);
assert.deepEqual(enviado.pedido.frete, { servico: 'PAC', valor: 20.5, peso_g: 1300, dias_uteis: 8 });
assert.equal(enviado.pedido.total, 470.47); assert.equal(enviado.pedido.cliente.cpf, CPF); assert.equal(enviado.pedido.endereco.cep, '12903010');
assert.deepEqual(enviado.pedido.pagamento, { forma: 'pix', parcelas: 1, transacao: 'T123' });
assert.equal(env.DB._db.prepare('SELECT itens FROM sacolas').get().itens, '[]', 'sacola paga foi esvaziada');
painel.blingFalha = false;
r = await req('/api/admin/pedido', { method: 'POST', headers: KEY, body: { acao: 'bling', numero: 'LV100001', simular: false } });
assert.deepEqual(r.j.bling, { id: 777, numero: '9001' });
row = env.DB._db.prepare('SELECT * FROM pedidos').get(); assert.equal(row.bling_id, 777); assert.equal(row.bling_erro, null);
// pago de novo / reenvio: nao duplica
const nb = painel.bling.length;
r = await req('/api/admin/pedido', { method: 'POST', headers: KEY, body: { acao: 'pago', numero: 'LV100001' } });
assert.equal(r.j.bling.ja_enviado, true); assert.equal(painel.bling.length, nb);
r = await req('/api/admin/pedido', { method: 'POST', headers: KEY, body: { acao: 'cancelar', numero: 'LV100001' } }); assert.equal(r.st, 400);
r = await req('/pedido/LV100001/'); assert.match(r.t, /Pagamento confirmado/);
// sacola vazia: checkout volta pra sacola; sacola nova gera pedido novo
r = await req('/finalizar/'); assert.equal(r.st, 302); assert.equal(r.h.get('location'), '/carrinho/');
await req('/api/sacola', { method: 'POST', body: { acao: 'adicionar', produto_id: 9, variante_id: 1, qtd: 4 } });
r = await req('/api/pedido', { method: 'POST', body: { endereco_id: endId, servico: 'PAC' } });
assert.equal(r.j.numero, 'LV100002'); assert.equal(r.j.total, 599.96, 'acima de 599: PAC gratis');
r = await req('/api/admin/pedido', { method: 'POST', headers: KEY, body: { acao: 'cancelar', numero: 'LV100002' } }); assert.equal(r.j.ok, true);
r = await req('/conta/'); assert.doesNotMatch(r.t, /LV100002/, 'cancelado nao aparece');
// data do Bling em Brasilia
assert.equal(agoraBrt(Date.UTC(2026, 11, 10, 1, 30)), '2026-12-09 22:30:00');
assert.equal(paraBling({ numero: 'LV1', pago_em: '2026-12-09 22:30:00', cliente: {}, endereco: {}, itens: [], frete: {}, total: 0 }).data, '2026-12-09 22:30:00');
console.log('OK - todos os testes de finalizar compra e pedido passaram');
