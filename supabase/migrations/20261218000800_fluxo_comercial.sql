-- Garimpo · Migração 8: fluxo comercial (só aditiva — nada existente é removido ou perde dado).
-- Novo status "negociacao" entre contatado e fechou; motivo de perda; view de relatório com detalhes.

alter type status_oportunidade add value if not exists 'negociacao' after 'contatado';
