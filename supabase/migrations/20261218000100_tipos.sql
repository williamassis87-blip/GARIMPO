-- Garimpo · Migração 1: extensões e tipos
create extension if not exists pgcrypto;

create type papel_revenda      as enum ('admin', 'vendedor');
create type origem_oportunidade as enum ('base', 'publico', 'suporte', 'comercial');
create type urgencia_nivel      as enum ('alta', 'media', 'baixa');
create type status_oportunidade as enum ('nova', 'contatado', 'fechou', 'perdida');
create type origem_conversa     as enum ('gestor7', 'manual', 'whatsapp');
