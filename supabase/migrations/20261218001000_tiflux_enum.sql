-- Garimpo · Migração 10: origens de conversa do Tiflux (enum separado: só pode ser usado após o commit).
alter type origem_conversa add value if not exists 'tiflux_ticket';
alter type origem_conversa add value if not exists 'tiflux_chat';
