# Garimpo — Plano da Fase 1 (para aprovação)

Status: **aguardando aprovação**. Nenhum código de aplicação foi escrito ainda.
Prontos para revisão: migrações do banco, políticas RLS e teste de isolamento.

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

## 6. Riscos abertos

- **Gestor 7:** sem documentação nem autorização para uma empresa de terceiro. O piloto depende de CSV até isso chegar.
- **Google Places (fase 2):** a API oficial devolve no máximo 5 avaliações por lugar. Contar "14 reclamações no mês" não é possível por ela; o diagnóstico público precisa ser redesenhado antes da fase 2.
- **Mapeamento de produtos:** se a revenda não vincular os produtos assinados ao portfólio, a lacuna fica errada. A tela de importação precisa obrigar esse vínculo.
- **MCP:** só vale se os vendedores usarem o Claude no dia a dia. Validar com a Plan antes de construir.

## 7. Como rodar os testes de banco localmente

```bash
createdb garimpo_teste
psql -d garimpo_teste -f supabase/tests/_stub_supabase.sql
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -d garimpo_teste -f "$f"; done
psql -d garimpo_teste -f supabase/tests/rls_isolamento.sql
```
