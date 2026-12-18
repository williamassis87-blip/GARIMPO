-- Garimpo · Dados fictícios para testes (NÃO são dados reais).
-- 1 revenda de demonstração, portfólio com mapa de sinais, 30 restaurantes fictícios.
-- Vendedores não entram aqui: são usuários do Auth, criados por convite no painel.
-- Idempotente: apaga e recria só a revenda de demonstração.

delete from revendas where cnpj = '00.000.000/0001-00';

with r as (
  insert into revendas (nome, cnpj, plano, gestor7_subdominio)
  values ('Revenda Demonstração', '00.000.000/0001-00', 'piloto', 'demo.gestor7.com.br')
  returning id
)
insert into portfolio_itens (revenda_id, produto, descricao, preco_mensal, preco_implantacao, sinais_de_venda)
select r.id, p.produto, p.descricao, p.mensal, p.impl, p.sinais from r, (values
  ('PDV Colibri',          'Frente de caixa',                         189.90, 450.00, 'Base de todo cliente.'),
  ('Qnow',                 'Chamada de senha / fila',                  89.90, 150.00, 'Reclamação de fila e demora; perguntas sobre chamar cliente pelo número; evento ou festa.'),
  ('Totem de autoatendimento','Pedido sem fila no balcão',           249.90, 900.00, 'Reclamação de fila e demora no balcão.'),
  ('Painel de pedidos',    'KDS / painel na cozinha e retirada',       79.90, 200.00, 'Demora; pedido esquecido na cozinha; fila na retirada.'),
  ('Tablet na mesa',       'Pedido pelo cliente na mesa',             129.90, 300.00, 'Pedido errado ou faltando; demora para ser atendido.'),
  ('Cardápio digital',     'Cardápio por QR Code',                     59.90, 100.00, 'Pedido errado; cardápio desatualizado.'),
  ('Colibri Delivery',     'Delivery próprio e integrações',          149.90, 250.00, 'Nota baixa ou atraso no delivery; reclamação de pedido de app.'),
  ('Retaguarda multi-loja','Gestão centralizada de várias unidades',  199.90, 600.00, 'Nova unidade; abertura de filial.'),
  ('Cannoli',              'Fidelidade e CRM',                         99.90, 150.00, 'Muitas avaliações de clientes fiéis; clientes recorrentes.'),
  ('Módulo Ficha',         'Venda por ficha em eventos',               69.90, 100.00, 'Evento ou festa; venda em barraca.')
) as p(produto, descricao, mensal, impl, sinais);

with r as (select id from revendas where cnpj = '00.000.000/0001-00'),
c(n, nome, cidade, bairro, segmento) as (values
  (1,'Cantina Bella Nonna','São Paulo','Bela Vista','Italiano'),
  (2,'Burger do Zé','São Paulo','Pinheiros','Hamburgueria'),
  (3,'Sushi Kaze','São Paulo','Liberdade','Japonês'),
  (4,'Padaria Pão Dourado','Santo André','Centro','Padaria'),
  (5,'Churrascaria Fogo Alto','São Bernardo do Campo','Rudge Ramos','Churrascaria'),
  (6,'Açaí da Praça','Guarulhos','Centro','Açaíteria'),
  (7,'Pizzaria Forno a Lenha','São Paulo','Mooca','Pizzaria'),
  (8,'Bistrô Alecrim','Campinas','Cambuí','Bistrô'),
  (9,'Boteco do Largo','São Paulo','Vila Madalena','Bar'),
  (10,'Temakeria Onda','Osasco','Centro','Japonês'),
  (11,'Restaurante Sabor Caseiro','São Paulo','Lapa','Self-service'),
  (12,'Lanchonete Ponto Certo','Barueri','Alphaville','Lanchonete'),
  (13,'Cafeteria Grão Fino','São Paulo','Jardins','Cafeteria'),
  (14,'Espetinho do Gaúcho','Diadema','Centro','Espetaria'),
  (15,'Taqueria El Sol','São Paulo','Itaim Bibi','Mexicano'),
  (16,'Pastelaria Feira Livre','São Paulo','Santana','Pastelaria'),
  (17,'Restaurante Mar Azul','Santos','Gonzaga','Frutos do mar'),
  (18,'Hamburgueria Smash Bros','Campinas','Barão Geraldo','Hamburgueria'),
  (19,'Doceria Açúcar Mascavo','São Paulo','Perdizes','Doceria'),
  (20,'Cozinha Árabe Sahara','São Paulo','Brás','Árabe'),
  (21,'Pizzaria Napoli Express','Jundiaí','Centro','Pizzaria'),
  (22,'Restaurante Prato Feito','Mauá','Centro','Self-service'),
  (23,'Bar e Petiscaria Esquina','São Paulo','Tatuapé','Bar'),
  (24,'Poke House Aloha','São Paulo','Moema','Havaiano'),
  (25,'Galeteria Dom Galeto','Sorocaba','Campolim','Galeteria'),
  (26,'Sorveteria Gelato Mio','São Paulo','Vila Mariana','Sorveteria'),
  (27,'Restaurante Vegano Raiz','São Paulo','Consolação','Vegano'),
  (28,'Lanches Tio Bigode','Carapicuíba','Centro','Lanchonete'),
  (29,'Cervejaria Lúpulo Bravo','Ribeirão Preto','Jardim Sumaré','Cervejaria'),
  (30,'Food Hall Mercado Novo','São Paulo','Centro','Praça de alimentação')
)
insert into clientes (revenda_id, id_externo, nome, cnpj, cidade, bairro, segmento, cliente_desde, valor_mensal)
select r.id, 'DEMO-' || lpad(c.n::text, 3, '0'), c.nome,
       '00.000.' || lpad(c.n::text, 3, '0') || '/0001-' || lpad((c.n * 7 % 100)::text, 2, '0'),
       c.cidade, c.bairro, c.segmento,
       date '2019-01-01' + (c.n * 53) % 2000, 0
from r, c;

-- Assinaturas: todos têm PDV; demais produtos distribuídos de forma determinística.
insert into assinaturas (revenda_id, cliente_id, portfolio_item_id, produto, valor_mensal, desde)
select cl.revenda_id, cl.id, p.id, p.produto, p.preco_mensal, cl.cliente_desde
from clientes cl
join portfolio_itens p on p.revenda_id = cl.revenda_id
where cl.id_externo like 'DEMO-%'
  and (p.produto = 'PDV Colibri'
       or (p.produto = 'Colibri Delivery'      and substr(cl.id_externo, 6)::int % 2 = 0)
       or (p.produto = 'Cardápio digital'      and substr(cl.id_externo, 6)::int % 3 = 0)
       or (p.produto = 'Painel de pedidos'     and substr(cl.id_externo, 6)::int % 4 = 0)
       or (p.produto = 'Qnow'                  and substr(cl.id_externo, 6)::int % 5 = 0)
       or (p.produto = 'Cannoli'               and substr(cl.id_externo, 6)::int % 6 = 0)
       or (p.produto = 'Retaguarda multi-loja' and substr(cl.id_externo, 6)::int in (5, 17, 30)));

-- Uma assinatura sem vínculo com o portfólio (simula nome diferente vindo do Gestor 7).
insert into assinaturas (revenda_id, cliente_id, produto, valor_mensal, desde)
select revenda_id, id, 'COLIBRI TOTEM AUTOATEND. v2', 249.90, date '2024-03-01'
from clientes where id_externo = 'DEMO-030';

update clientes cl set valor_mensal = s.total
from (select cliente_id, sum(valor_mensal) total from assinaturas group by 1) s
where s.cliente_id = cl.id and cl.id_externo like 'DEMO-%';

-- Duas conversas de suporte coladas manualmente (exemplo para o diagnóstico).
insert into conversas (revenda_id, cliente_id, origem, id_externo, encerrado_em, mensagens)
select revenda_id, id, 'manual', 'DEMO-CHAMADO-1', now() - interval '3 days',
  '[{"autor":"cliente","texto":"Tem como chamar o cliente pelo número do pedido? No sábado a fila no balcão ficou enorme.","enviado_em":"2026-12-15T14:02:00-03:00"},
    {"autor":"tecnico","texto":"Hoje o sistema de vocês não tem essa função, só imprime a senha no cupom.","enviado_em":"2026-12-15T14:10:00-03:00"}]'::jsonb
from clientes where id_externo = 'DEMO-002';
insert into conversas (revenda_id, cliente_id, origem, id_externo, encerrado_em, mensagens)
select revenda_id, id, 'manual', 'DEMO-CHAMADO-2', now() - interval '6 days',
  '[{"autor":"cliente","texto":"Vamos abrir a segunda loja em março, dá para ver o estoque das duas no mesmo lugar?","enviado_em":"2026-12-12T10:30:00-03:00"},
    {"autor":"tecnico","texto":"Vou passar para o comercial te retornar.","enviado_em":"2026-12-12T10:41:00-03:00"}]'::jsonb
from clientes where id_externo = 'DEMO-007';
