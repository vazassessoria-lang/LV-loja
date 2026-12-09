# LV Loja — loja própria da Leticia Vaz Store

Loja online própria da **Leticia Vaz Store** (Nicole Riccio Vaz Ltda, CNPJ 22.766.280/0001-86), em construção
para substituir a Nuvemshop. Roda **em paralelo** em `https://lv-loja.vazassessoria.workers.dev` (escondida do Google).

## Como funciona
- **Cloudflare Worker** (`src/index.js`) + **D1** `lv-loja-db` + arquivos fixos em `public/`.
- **Catálogo:** a cada 30 min o cron puxa do painel (`lv-dashboard` → `/api/loja/catalogo` e `/api/loja/categorias`):
  fotos, textos, variações e preço da Nuvemshop + saldo e prazo de produção do Bling Nicole. A loja só LÊ.
- **Frete:** `/api/frete` → painel `/api/loja/frete` (Correios, contrato 9912431555, preço do contrato + prazo).
  Prazo mostrado = produção (crossdocking do Bling: 0 pronta entrega, 2 sob encomenda) + Correios, em dias úteis.
  Frete grátis acima de R$ 599 na opção mais barata (regra da loja atual).
- **Rotas iguais às da loja atual:** `/produtos/{handle}/`, `/{categoria}/`, `/{categoria}/{sub}/` — virada sem perder Google.

## Rodar e testar
```bash
node --no-warnings tests/loja.test.mjs          # testes (sem rede)
node --no-warnings tests/servidor_local.mjs     # loja em http://localhost:8787 com o catálogo REAL do painel
```
Deploy: push na `main` → GitHub Actions (`.github/workflows/deploy.yml`) → `wrangler deploy`.
Sincronizar na hora: `POST /api/admin/sync` com `X-Scheduler-Key`.

## Sacola e conta (v0.2, 19/11/2026)
- **Sacola** no servidor (D1 `sacolas`, cookie `lv_sacola`, 90 dias). O navegador só manda produto/variação/quantidade;
  preço e estoque são sempre recalculados do catálogo. Logada, a sacola leva o CPF (base pro carrinho abandonado).
- **Conta por CPF** = mesma conta do LV Club (no painel: `loyalty_customers`/`loyalty_devices`). CPF → link de acesso
  no e-mail (sem senha, 1 h, uso único) → aparelho lembrado 180 dias (cookie `lv_conta`). Cliente nova: cadastro
  (CPF, nome, e-mail, celular) só vira conta depois do clique no e-mail. Conta mostra pontos do LV Club e pedidos.
- Páginas pessoais (`/carrinho/`, `/conta/`) são `private, no-store`.

## Enderecos (v0.3, 19/11/2026)
- Tabela `enderecos` (D1 da loja) presa ao CPF da conta; ate 10, um principal. CEP preenche rua/bairro/cidade/UF
  pela API CEP dos Correios (painel `/api/loja/cep`, cache 30 dias). Rotas `/api/cep` e `/api/conta/enderecos`.

## Finalizar compra e pedido no Bling (v0.4, 09/12/2026)
- `/finalizar/` (precisa estar logada; sem login vai pra `/conta/` e o link do e-mail volta pro checkout):
  escolhe endereco salvo e PAC/SEDEX. Preco, frete e frete gratis sao recalculados no servidor.
- `POST /api/pedido` cria o pedido (tabela `pedidos`, numero `LV100001`...). Uma sacola = no maximo um pedido
  aguardando pagamento (finalizar de novo atualiza o mesmo). `/pedido/{numero}/` so a dona ve.
- Pago -> pedido de venda no **Bling Nicole** pelo painel (`/api/loja/pedido-bling`): cliente pelo CPF (cadastra se
  nao existir), produtos pelo SKU, servico "PAC/SEDEX CONTRATO AG", sem duplicar.
- Hoje "pago" e' manual (sem Appmax): `POST /api/admin/pedido` com `X-Scheduler-Key`, corpo
  `{"acao":"pago","numero":"LV100001","pagamento":{"forma":"pix","transacao":"..."}}`.
  Outras acoes: `"bling"` (`simular` e' o padrao; `simular:false` reenvia), `"cancelar"`, `"ver"`.
  Quando a Appmax entrar, o aviso de pagamento chama `marcarPago()` (src/pedidos.js).

## SEO (v0.5, 09/12/2026)
- `/sitemap.xml` (home, /produtos/, /contato/, paginas, TODAS as categorias com caminho completo, produtos com foto)
  e `robots.txt` com `Sitemap:`. Enquanto `LOJA_NOINDEX="1"` o robots continua bloqueando tudo.
- URLs sempre no dominio final (www.leticiavazstore.com.br), iguais as da Nuvemshop: conferidas as 1.826 do
  sitemap atual em 09/12/2026.
- Dados estruturados: Product com uma Offer por variacao (preco, estoque, SKU, GTIN valido), BreadcrumbList,
  Organization + WebSite (busca). Titulo/descricao: os de SEO da Nuvemshop (produto e categoria); sem eles,
  o mesmo padrao automatico da Nuvemshop. Open Graph pra compartilhar no WhatsApp/Instagram.
- Paginas institucionais copiadas do site atual (`src/paginas.js`, rota `POST /api/admin/paginas/importar`).
  **Reimportar antes da virada** se alguma for editada na Nuvemshop. Paginas que sao programa (LV Club, quiz,
  avaliacao, feed) tem redirecionamento TEMPORARIO (302) em `REDIRECIONAR_TEMP` ate ganharem versao aqui.
- Redirecionamentos 301: `/search/` -> `/busca`, `/account/*` -> `/conta/`, `/comprar/` `/checkout/*` -> `/carrinho/`,
  `/{categoria}/page/N/` -> `/{categoria}/`.
- Fotos das paginas e produtos ainda no CDN da Nuvemshop: copiar pro R2 antes de cancelar a Nuvemshop.

## Fotos no R2 (v0.6, 09/12/2026)
- Bucket `lv-loja-fotos` (binding `FOTOS`). Toda foto da loja sai por `/fotos/<caminho>` (mesmo caminho da
  Nuvemshop: `products/...`, `themes/...`, `rte/...`), com cache de 1 ano.
- Foto que ainda nao esta no R2 e' buscada na Nuvemshop na hora, guardada e entregue (nada quebra).
- Copia em massa: `POST /api/admin/fotos/copiar` `{"inicio":0,"max":40}` (X-Scheduler-Key); repetir com o
  `proximo` devolvido ate `terminou:true`. Rodar de novo antes de cancelar a Nuvemshop (copia so o que falta).
- Google/compartilhamento (schema, og:image, sitemap) usam a foto original enquanto `LOJA_NOINDEX="1"` e a
  nossa (`https://www.leticiavazstore.com.br/fotos/...`) depois da virada.

## Status (09/12/2026, v0.6)
Pronto: vitrine, frete e prazo, sacola, conta por CPF, endereços, finalizar compra, pedido -> Bling, SEO, fotos no R2.
Falta: pagamento (Appmax), pontos LV Club dos pedidos daqui, página do LV Club, trocas (TroqueCommerce).
