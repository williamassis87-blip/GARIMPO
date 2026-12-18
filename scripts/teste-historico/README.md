# Passo 1 — teste com histórico (Tiflux)

Lê 60 a 90 dias de tickets e chats de WhatsApp do Tiflux da revenda, faz a triagem (Claude Haiku 5.5),
a análise (Claude Sonnet 5.5) em lote e gera `saida/oportunidades.csv` para o comercial avaliar.
**Pare aqui:** o passo 2 só começa depois da avaliação (ver `docs/PLANO-V1.md`).

## Antes de rodar
1. Contrato com a revenda cobrindo o tratamento dos dados (LGPD) — os dados são conversas dos clientes dela.
2. Token da API v2 do Tiflux da revenda (licença paga por usuário).
3. Chave da Anthropic.
4. `catalogo.json` com os produtos reais da revenda (modelo em `catalogo.exemplo.json`).

## Rodar
```bash
npm install
TIFLUX_TOKEN=... node --experimental-strip-types src/main.ts coletar --dias 90
ANTHROPIC_API_KEY=... node --experimental-strip-types src/main.ts analisar --catalogo catalogo.json --limite 50
ANTHROPIC_API_KEY=... node --experimental-strip-types src/main.ts analisar --catalogo catalogo.json
```
Comece com `--limite 50` para ver qualidade e custo antes de rodar tudo.

`dados/` e `saida/` contêm conversas de clientes: ficam fora do Git e devem ser apagados ao fim do teste.

## Testes (sem rede)
```bash
npm run teste
node --experimental-strip-types src/main.ts coletar --fixtures
```
