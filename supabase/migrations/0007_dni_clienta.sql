-- ============================================================================
-- DNI de la clienta.
--
-- Opcional: las fichas existentes no lo tienen y no todas las clientas lo dan.
-- Cuando se registra debe tener 8 dígitos y no puede repetirse entre fichas,
-- así sirve para encontrar a la clienta sin ambigüedad.
-- ============================================================================

alter table public.clientas
  add column dni text check (dni ~ '^[0-9]{8}$');

create unique index clientas_dni_idx on public.clientas (dni) where dni is not null;

comment on column public.clientas.dni is
  'DNI de 8 dígitos. Opcional, único entre las fichas que lo tienen.';
