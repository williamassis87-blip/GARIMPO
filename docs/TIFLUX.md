# Tiflux — o que a documentação oficial diz (lido em 18/12/2026)

Fontes: guia-de-uso.tiflux.com (API v2, Webhook de Tickets, Webhook de Chats) e a especificação OpenAPI
servida em `https://api.tiflux.com/api/v2/` (OpenAPI 3.0.1, 148 rotas).
Legenda: **[Certeza]** está escrito na documentação · **[Provável]** dedução · **[Confirmar]** só com chamada real.

## API v2
- Base: `https://api.tiflux.com/api/v2` (HTTPS obrigatório). **[Certeza]**
- Autenticação: `Authorization: Bearer <token>` (JWT). **[Certeza]**
- Licença **por usuário**, paga à parte. **[Certeza]** → a Plan precisa ter (ou comprar) uma licença de API v2.
- Limite: **120 requisições/minuto**. **[Certeza]**
- Paginação: `offset` (página) e `limit` (padrão 20, **máx. 200**). **[Certeza]**

### Tickets
- `GET /tickets` — filtros `filter_by` (`open`|`closed`|`all`, padrão `open`), `date_type` (padrão `created_at`),
  `start_datetime`/`end_datetime` (ISO 8601), `update_start_datetime`/`update_end_datetime`, `client_ids`, `desk_ids`. **[Certeza]**
  Item traz `ticket_number`, `client {id, name}`, `requestor {name, email, telephone}`, `created_at`, `is_closed`, `last_answer_type`. **[Certeza]**
- `GET /tickets/{ticket_number}/answers` — "respostas (comunicações com o cliente)". Item: `id`, `answer_origin`,
  `answer_time`, `author` (texto), `user_id`, `name`, `files_count`. **[Certeza]**
  - O texto da resposta parece estar em `name`. **[Confirmar]**
  - Cliente × técnico: provavelmente `user_id` nulo = cliente. **[Confirmar]**
- `GET /tickets/{ticket_number}/internal_communications` — notas internas (técnico ↔ técnico). Úteis, mas não são fala do cliente.
- CNPJ do cliente: não vem na lista de tickets; buscar em `GET /clients/{id}`. **[Provável]**

### Chats (WhatsApp)
- `GET /chats/archived` — chats finalizados. Filtros `created_at_start/end`, `finished_at_start/end`, `client_id`,
  `origins` (`whatsapp`, `whatsapp_web`, `gupshup`, `whatsapp_cloud`, `chat`, `site_widget`, `campaign`), `order_by`. **[Certeza]**
  Item: `id`, `client`, `requestor`, `created_at`, `last_client_message`, `ticket {number, title}`. **[Certeza]**
- `GET /chats/{id}/messages` — `text`, `direction` (`inbound`|`outbound`), `author.type` (`client`|`attendant`),
  `type` (`text`|`attachment`...), `created_at`; opção `include_image_transcription`. **[Certeza]**

## Webhooks
- **Ticket**: gatilhos "aberto", "nova resposta", "altera estágio", "permanece por um tempo". Segurança: o Tiflux envia
  `Authorization: Bearer <token>` com o token que nós definimos. **[Certeza]**
  - **O payload NÃO traz o texto da nova resposta**: traz o ticket (com `description` em HTML da abertura) e
    `last_answer_type`. **[Certeza]** → a cada webhook é preciso buscar `/tickets/{n}/answers` na API.
  - 3 novas tentativas só em erro de conexão; erro HTTP (401/500) não é reenviado. **[Certeza]**
- **"Webhook de chats"** do briefing é a ação **"Automação com Integração" do chatbot**: só dispara quando o fluxo
  do robô chega nessa ação e envia **só a última mensagem do usuário**. Requer API v2 contratada. **[Certeza]**
  → **Não serve para capturar as conversas de WhatsApp entre técnico e cliente.** Para chats, o caminho é consultar
  `GET /chats/archived` + `/chats/{id}/messages` periodicamente.

## Consequências para o briefing
1. Critério "mensagem nova em < 1 minuto" é viável para tickets (webhook + 1 chamada), **não para chats** (consulta
   periódica). Como o resumo é diário, propor: chats consultados a cada 15 minutos (ou só na rodada diária).
2. Cada ticket custa 1 chamada a mais (respostas); cada chat, 1+ (mensagens). Com 120 req/min, 90 dias de histórico
   com ~3.000 conversas levam ~30 min de coleta. **[Provável]**

## Confirmado em chamada real (18/12, com token inválido de propósito)
- `GET /chats/archived` existe e exige o token: com token inválido responde
  `401 {"error_code":40101,"message":"Problems with Authorization","detail":{"error":["Not enough or too many segments"]}}`.
  → o token é **JWT** (três partes separadas por ponto). A tela de configuração já valida esse formato.
- Ainda a confirmar com token válido: campo do texto da resposta de ticket, cliente × técnico, início da paginação.
