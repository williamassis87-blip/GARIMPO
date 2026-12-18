# Garimpo — Plano da Fase 1 (para aprovação)

Status: **aprovado em 18/12/2026**. Projeto Supabase `Garimpo` (sa-east-1) criado, 5 migrações aplicadas,
teste de isolamento 15/15 no projeto real e dados fictícios carregados (`supabase/seed.sql`).

## 1. Estrutura de pastas

```
garimpo/
├── docs/
│   └── PLANO.md                      ← este arquivo
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   │   ├── 20261218000100_tipos.sql
│   │   ├── 20261218000200_tabelas.sql
│   │   ├── 20261218000300_funcoes_acesso.sql
│   │   ├── 20261218000400_rls.sql
│   │   └── 20261218000500_lacunas_e_painel.sql
│   ├── seed.sql                      ← (após aprovação) 1 revenda fictícia, 30 clientes
│   ├── tests/
│   │   ├── _stub_supabase.sql        ← simula auth/roles do Supabase num Postgres local
│   │   └── rls_isolamento.sql        ← 15 verificações de isolamento entre revendas/papéis
│   └── functions/
│       ├── _shared/
│       │   ├── supabase.ts           ← clientes (service_role e com JWT do usuário)
│       │   ├── anthropic.ts          ← chamada à API + registro em uso_ia
│       │   ├── schemas.ts            ← zod: saída do diagnóstico, CSV, conversa
│       │   └── gestor7/
│       │       ├── client.ts         ← interface Gestor7Client
│       │       ├── mock.ts           ← implementação mock (fase 1)
│       │       └── http.ts           ← implementação real (quando houver documentação)
│       ├── importar-csv/             ← base de clientes + assinaturas
│       ├── importar-conversa/        ← colagem manual de conversa de suporte
│       ├── sincronizar-gestor7/      ← roda o conector (mock por enquanto)
│       ├── diagnosticar-cliente/     ← IA: lacunas + dados → oportunidades
│       ├── diagnostico-semanal/      ← chamado pelo pg_cron, enfileira a carteira
│       ├── enviar-alertas/           ← e-mail (fase 1)
│       └── mcp/                      ← servidor MCP (depois do piloto)
└── apps/web/                         ← React + Vite + Tailwind
    └── src/
        ├── paginas/  Hoje, Carteira, FichaCliente, Oportunidades, Configuracao, Admin, Login
        ├── componentes/
        ├── lib/      supabase.ts, formatacao.ts
        └── hooks/
```

## 2. Banco de dados — o que mudou em relação ao briefing

Peço aprovação explícita destes desvios:

| # | Mudança | Por quê |
|---|---|---|
| 1 | `oportunidades.portfolio_item_id` (FK) em vez de `produto` texto | Garante no banco que a IA só sugere item do portfólio. Texto livre deixaria passar produto inventado. |
| 2 | `assinaturas` tem `produto` (texto da fonte) **e** `portfolio_item_id` (vínculo) | O nome no Gestor 7/CSV dificilmente bate com o portfólio. Lacuna só é calculada sobre itens vinculados; sem vínculo, não gera oportunidade (regra "na dúvida, não cria"). |
| 3 | `revenda_id` em todas as tabelas filhas | Isolamento por tenant em uma comparação simples, sem depender de join. |
| 4 | Tabela `admins_garimpo` | O briefing não dizia como identificar o admin do Garimpo. |
| 5 | Tabela `integracoes_gestor7` + token no **Supabase Vault** | Secrets de Edge Function são globais do projeto; com várias revendas, cada token precisa ficar no Vault, referenciado por revenda. Continua fora do código e do repositório. |
| 6 | Tabela `uso_google` | O briefing pede custo do Google por revenda, mas não tinha onde gravar. |
| 7 | Um usuário pertence a **uma** revenda | Simplifica a RLS. Se um vendedor trabalhar para duas revendas, precisa de dois logins. |
| 8 | `oportunidades.fechado_em` | A métrica "R$ por mês" precisa da data do fechamento, não da criação. |
| 9 | Origem `whatsapp` em `conversas` | Deixa a fase 4 prevista sem nova migração. |

Regras garantidas pelo banco:
- Índice único parcial: **uma oportunidade aberta por cliente + produto** (regra "não duplicar").
- `status = 'fechou'` exige `valor_fechado`.
- Chaves únicas `(revenda_id, id_externo)` para não duplicar importações.

## 3. RLS — resumo

| Quem | Vê | Escreve |
|---|---|---|
| Vendedor | Clientes atribuídos a ele e tudo pendurado neles | Só `status` e `valor_fechado` das oportunidades dele (grant por coluna) |
| Admin da revenda | Tudo da própria revenda, inclusive custo | Portfólio, clientes, vendedores, assinaturas, conversa manual, integração |
| Admin do Garimpo | Tabela `revendas` e `admin_uso_por_revenda()` (só agregados) | Criar e ativar/desativar revendas |
| Edge Functions | Tudo (service_role) | Diagnósticos, oportunidades, sinais, alertas, uso |
| Anônimo | Nada | Nada |

Testado em Postgres 16 local: `supabase/tests/rls_isolamento.sql` (15 de 15 ok), mais 2 tentativas
negativas (vendedor criando oportunidade e alterando `motivo`), ambas bloqueadas.

## 4. Funções compartilhadas por painel e MCP

`ligacoes_de_hoje()`, `ficha_cliente(id)`, `atualizar_oportunidade(id, status, valor)`, views `lacunas` e
`resultado_mensal`. Todas rodam com as permissões do usuário logado, então a RLS vale para o MCP
igual vale para o painel. O MCP **nunca** usa service_role.

## 5. Ordem de construção (após aprovação)

1. Projeto Supabase + migrações + seed (revenda fictícia, 30 clientes).
2. `importar-csv` + tela de configuração (portfólio, vendedores, mapeamento produto → item).
3. `Gestor7Client` + mock + `sincronizar-gestor7`.
4. `diagnosticar-cliente` (IA, zod, nova tentativa, registro em `uso_ia`) + `diagnostico-semanal` (pg_cron).
5. Telas Hoje, Carteira/Ficha, Oportunidades, Topo com métricas.
6. Alerta por e-mail.
7. Deploy do painel + domínio.

## 5.1 Andamento (18/12)

Feito:
- Migração 6: `oportunidade_eventos` (histórico de status por gatilho) + view `relatorio_oportunidades`.
- Painel web (`apps/web`): login, Hoje (com indicadores do topo), Carteira, Ficha do cliente,
  Oportunidades (funil + mudança de status), **Relatórios**, Configuração (somente leitura).
- Dados de demonstração: 3 usuários (`admin@`, `vendedor1@`, `vendedor2@demo.garimpo.test`; senha fora do repositório),
  90 oportunidades fictícias com 6 meses de histórico (`supabase/seed_demo_oportunidades.sql`).
- Testado no navegador contra o Supabase real: login, drill-down, RLS (vendedor vê só 15 clientes), sem erros no console.

Também feito (18/12, segunda parte):
- `diagnosticar-cliente` (Edge Function, Claude Opus 5.5, saída estruturada + zod + 1 nova tentativa, custo em `uso_ia`).
  Regras fora da IA em `_shared/regras.ts`: só produto em lacuna, evidência conferida contra a fonte, base = urgência baixa, máx. 3.
  **Nunca rodou com IA:** o secret `ANTHROPIC_API_KEY` não está no projeto (função `saude` confirma).
- Importação de CSV (`importar_base`) + vínculo produto → portfólio (`vincular_produto`, view `produtos_sem_vinculo`).
- Colar conversa de suporte na ficha do cliente.
- `Gestor7Client` (interface) + `Gestor7Mock` + conversores para `importar_base`/`conversas`. Sem `http.ts` até a documentação chegar.

Testes: `supabase/tests/*.sql` (RLS e importação), `*.test.ts` (regras, CSV, conversa, Gestor 7) — todos passando.

Deploy (18/12): Railway, projeto `garimpo`, serviço `garimpo-web` (raiz `apps/web`, Dockerfile + Caddy),
deploy automático a cada push na `main` que mexa em `apps/web/**`.
Endereço provisório: https://garimpo-web-production-bc89c394.up.railway.app
Domínio próprio: **app.usegarimpo.com.br** (criado no Railway; aguarda registro do domínio e DNS no registro.br):
- CNAME `app` → `2slfxw2p.up.railway.app`
- TXT `_railway-verify.app` → `railway-verify=a4e2c830ea3980d4660feaa1a65906764b193e56db2bc14734a86523e8500d29`
O domínio raiz (usegarimpo.com.br) fica livre para um site de apresentação: o DNS do registro.br não aceita CNAME na raiz.
Tema claro/escuro/sistema (escala de cores por variáveis CSS; paleta dos gráficos validada nos dois fundos).

Pendente da fase 1: **primeiro diagnóstico real (bloqueado pela chave)**, rotina semanal (pg_cron), alertas por e-mail
(precisa de provedor), edição de portfólio/convite de vendedores, domínio próprio, URL do site nas configurações de Auth do Supabase.

**Antes de entrar dado real:** apagar a Revenda Demonstração e os 3 usuários de demonstração.

## 5.2 Redesign (18/12)

Interface reformulada (tema escuro padrão com a paleta do Garimpo + claro equivalente; Inter; sem emojis):
lista comercial em linhas, painel lateral com "por que estamos indicando", evidência, preço de tabela,
mensagem sugerida, ações e histórico; Carteira com contratados × não possui e última interação; Ficha com
histórico de interações; Relatórios separando Potencial × Realizado.
Banco (só aditivo, migrações 8 e 9): status `negociacao`, coluna `motivo_perda`, `atualizar_oportunidade(..., p_motivo)`.
Testado em navegador (desktop e celular): fluxo nova → em contato → em negociação → fechada e perda com motivo,
gravados com histórico; sem rolagem horizontal; alvos de toque de 44px; sem erros no console.
Limites honestos: motivos como "uso limitado" ou "upgrade" não aparecem porque não há dado de uso;
valor potencial é preço de tabela do portfólio, não valor negociado.

## 6. Novos pedidos (18/12)

### 6.1 Aba Relatórios (gráficos com drill-down)
Todos com filtro de período e respeitando a RLS (vendedor vê só o dele).
- **Funil de conversão:** nova → contatado → fechou / perdida, com taxa em cada etapa.
- **Roscas com drill:** fechado por origem → clique abre por produto → por vendedor → lista de clientes.
  Mesma rosca por urgência e por produto.
- **Linhas:** R$ fechado por mês (métrica principal); oportunidades criadas × fechadas por semana.
- **Tempo:** dias médios até o primeiro contato e até o fechamento.
- **Ranking de vendedores:** fechado, taxa de conversão, oportunidades paradas há mais de 7 dias.
- **Qualidade da IA:** % de oportunidades perdidas por origem e urgência. Se "alta" não converte mais
  que "baixa", a priorização está errada — é o alarme de que o vendedor vai parar de confiar.
- **ROI da revenda:** R$ fechado ÷ (custo IA + Google + mensalidade Garimpo). *Fora por enquanto:* sem a mensalidade definida o número engana; hoje o painel mostra o custo de IA em US$.
- Exige nova tabela `oportunidade_eventos` (histórico de status com data) para medir tempo e funil.

### 6.2 Integração com outros softwares
"Qualquer software" não é especificável; o desenho é uma porta de entrada e uma de saída genéricas:
- **API de entrada** (`POST /ingestao/clientes`, `/assinaturas`, `/conversas`) com chave por revenda,
  no formato padrão do briefing. Qualquer sistema que consiga mandar JSON pluga sem código nosso.
- **Webhooks de saída:** evento `oportunidade.criada` / `oportunidade.fechou` para CRM, WhatsApp, Zapier/n8n.
- **MCP** para assistentes de IA (seção 4).
- Adaptadores dedicados só para os 2–3 sistemas que as revendas realmente usam (Gestor 7 primeiro).

## 7. Riscos abertos

- **Gestor 7:** sem documentação nem autorização para uma empresa de terceiro. O piloto depende de CSV até isso chegar.
- **Google Places (fase 2):** a API oficial devolve no máximo 5 avaliações por lugar. Contar "14 reclamações no mês" não é possível por ela; o diagnóstico público precisa ser redesenhado antes da fase 2.
- **Mapeamento de produtos:** se a revenda não vincular os produtos assinados ao portfólio, a lacuna fica errada. A tela de importação precisa obrigar esse vínculo.
- **Lacunas = ruído:** nos dados fictícios, 30 clientes geram 224 lacunas (~7 por cliente). Sem a IA filtrar por evidência, o vendedor recebe uma lista inútil.
- **Aviso do Supabase:** `admin_uso_por_revenda` é security definer exposta a usuários logados — intencional, ela barra quem não é admin do Garimpo.
- **MCP:** só vale se os vendedores usarem o Claude no dia a dia. Validar com a Plan antes de construir.

## 8. Como rodar os testes de banco localmente

```bash
createdb garimpo_teste
psql -d garimpo_teste -f supabase/tests/_stub_supabase.sql
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -d garimpo_teste -f "$f"; done
psql -d garimpo_teste -f supabase/tests/rls_isolamento.sql
```
