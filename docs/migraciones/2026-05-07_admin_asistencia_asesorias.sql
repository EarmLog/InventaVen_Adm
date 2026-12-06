-- Migración aditiva para consola admin InventaVen.
-- No modifica tablas existentes. Aplicar manualmente en Supabase (esquema InventaVen).

create table if not exists "InventaVen".asesorias_usuario (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  asesor_nombre text not null default '',
  notas_admin text not null default '',
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references auth.users(id)
);

create table if not exists "InventaVen".sesiones_asistencia (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  admin_id uuid references auth.users(id),
  codigo text not null,
  estado text not null default 'pendiente', -- pendiente | activa | cerrada | expirada
  modo text not null default 'solo_lectura',
  creado_en timestamptz not null default now(),
  expira_en timestamptz not null default (now() + interval '2 hours'),
  cerrado_en timestamptz,
  observacion text not null default ''
);

create index if not exists sesiones_asistencia_usuario_idx
  on "InventaVen".sesiones_asistencia (usuario_id, creado_en desc);
create index if not exists sesiones_asistencia_codigo_idx
  on "InventaVen".sesiones_asistencia (codigo);

-- RLS: sin políticas para anon/authenticated (service role las gestiona desde Admin).
alter table "InventaVen".asesorias_usuario enable row level security;
alter table "InventaVen".sesiones_asistencia enable row level security;

-- Permitir que el usuario autenticado lea/cierre SOLO su sesión por código (para fase 4B).
-- Opcional y seguro: se limita a filas propias.
drop policy if exists "sesiones_asistencia_usuario_select" on "InventaVen".sesiones_asistencia;
create policy "sesiones_asistencia_usuario_select"
  on "InventaVen".sesiones_asistencia for select
  to authenticated
  using (usuario_id = auth.uid());

drop policy if exists "sesiones_asistencia_usuario_update" on "InventaVen".sesiones_asistencia;
create policy "sesiones_asistencia_usuario_update"
  on "InventaVen".sesiones_asistencia for update
  to authenticated
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid());
