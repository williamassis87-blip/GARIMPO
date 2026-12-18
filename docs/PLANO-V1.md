# Garimpo V1 — piloto Plan (Tiflux)

Este plano substitui o briefing anterior (18/12). Decisão: **reaproveitar o projeto Supabase existente**.

## Mapeamento das tabelas sugeridas no briefing → banco atual
| Briefing | Banco atual | O que falta acrescentar (passo 2) |
|---|---|---|
| `tenants` | `revendas` | segredo do webhook, e-mails do resumo, ref. ao token Tiflux (Vault) |
| `customers` | `clientes` | `tiflux_cliente_id`, telefone; chave CNPJ > id Tiflux > telefone |
| `messages` | `conversas` (mensagens em jsonb) | origem `ticket`/`chat`, `triage_status` por mensagem, `raw_payload` |
| `opportunities` | `oportunidades` | confiança (hoje `urgencia`), status `enviada`/`virou_proposta`/`descartada` |
| `products_catalog` | `portfolio_itens` (`sinais_de_venda`) | — |
| `runs` | `uso_ia` (por chamada) | tabela `execucoes` com custo por rodada |

## Respostas da documentação do Tiflux
Ver `docs/TIFLUX.md`. Principal: o "webhook de chats" é do chatbot e **não** captura as conversas;
chats entram por consulta periódica à API v2. Critério "< 1 minuto" vale só para tickets.

## Passo 1 (pronto para rodar): `scripts/teste-historico`
Bloqueios: contrato LGPD com a Plan · token da API v2 do Tiflux · chave da Anthropic · catálogo real da Plan.

**Critério para seguir ao passo 2** (a definir com o dono do projeto):
o comercial da Plan avalia as 30 oportunidades de maior confiança; se menos de 50% forem reais e acionáveis, não segue.

## A confirmar na primeira chamada real
- Campo do texto da resposta de ticket (`name`?) e como distinguir cliente × técnico (`user_id` nulo?).
- Paginação: `offset` começa em 1 (número da página)?
- Formato do link para abrir ticket/chat no Tiflux (para o e-mail).

## Passos 2 e 3 (feitos em 18/12, antes da avaliação do passo 1 — só a parte que serve qualquer resultado)
- Banco (migrações 10–13, só acréscimos): `integracoes_tiflux` (token no Vault), segredo do webhook (só hash),
  `execucoes` (custo por rodada), triagem por conversa, `apagar_dados_revenda` (LGPD), agendamento a cada 15 min.
- `ingest-tiflux`: webhook de tickets; segredo da revenda; busca as respostas na API; sem duplicar; sem texto em log;
  guarda só o payload mínimo (sem e-mail/telefone do solicitante).
- `sincronizar-tiflux`: chats finalizados + tickets que ficaram sem respostas; até 90 chamadas por revenda por rodada.
- Tela Configurações › Conexão com o Tiflux: token (vai para o cofre), URL e token do webhook, estado e erros legíveis.
- Testado em produção: 401 sem/errado segredo, gravação mascarada, repetição sem duplicar, agendamento autenticado
  pelo cofre, erro real do Tiflux registrado e exibido.

**Não feito de propósito (espera a avaliação do passo 1):** `daily-run` (triagem + análise diárias com IA) e e-mail do resumo.
Diferença do briefing: a triagem é por conversa, não por mensagem (a conversa é a unidade que a IA precisa ler).
