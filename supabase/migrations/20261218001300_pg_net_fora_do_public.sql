-- Garimpo · Migração 13: pg_net no esquema de extensões (aviso do verificador de segurança do Supabase).
drop extension if exists pg_net;
create extension pg_net with schema extensions;
