-- Esquema de base de datos para "Racha Libro de Mormón"
-- Ejecutar en el SQL Editor de Supabase

-- Habilitar extensiones necesarias
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- Tabla de perfiles de usuario
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    username text not null unique,
    email text not null,
    current_streak integer not null default 0,
    last_read_date date,
    created_at timestamptz not null default now()
);

-- Índice para búsqueda por email
create index if not exists idx_profiles_email on public.profiles(email);

-- Trigger para crear perfil automáticamente al registrarse
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
    insert into public.profiles (id, username, email)
    values (
        new.id,
        coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
        new.email
    );
    return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute procedure public.handle_new_user();

-- Tabla de registros de lectura
create table if not exists public.reading_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    photo_url text not null,
    chapter_reference text not null,
    reflection text,
    log_date date not null default current_date,
    created_at timestamptz not null default now(),
    unique (user_id, log_date)
);

-- Índices para consultas frecuentes
create index if not exists idx_reading_logs_user_date on public.reading_logs(user_id, log_date desc);
create index if not exists idx_reading_logs_date on public.reading_logs(log_date desc);

-- Bucket de almacenamiento para evidencias de lectura
-- Nota: Ejecutar esto en el dashboard de Supabase Storage o via CLI
-- insert into storage.buckets (id, name, public) values ('evidencias-lectura', 'evidencias-lectura', true);

-- Políticas de Row Level Security (RLS)

-- Habilitar RLS en perfiles
alter table public.profiles enable row level security;

-- Usuarios autenticados pueden leer todos los perfiles
create policy "Authenticated users can read all profiles"
    on public.profiles for select
    to authenticated
    using (true);

-- Usuarios solo pueden actualizar su propio perfil
create policy "Users can update own profile"
    on public.profiles for update
    to authenticated
    using (auth.uid() = id)
    with check (auth.uid() = id);

-- Habilitar RLS en registros de lectura
alter table public.reading_logs enable row level security;

-- Usuarios autenticados pueden leer todos los registros
create policy "Authenticated users can read all reading logs"
    on public.reading_logs for select
    to authenticated
    using (true);

-- Usuarios solo pueden insertar sus propios registros
create policy "Users can insert own reading logs"
    on public.reading_logs for insert
    to authenticated
    with check (auth.uid() = user_id);

-- Usuarios solo pueden actualizar sus propios registros
create policy "Users can update own reading logs"
    on public.reading_logs for update
    to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- Políticas para Storage (evidencias-lectura)
-- Nota: Configurar en el dashboard de Supabase Storage > Policies
-- Política de lectura pública:
--   create policy "Public read access" on storage.objects for select using (bucket_id = 'evidencias-lectura');
-- Política de subida autenticada:
--   create policy "Authenticated upload" on storage.objects for insert to authenticated with check (bucket_id = 'evidencias-lectura' and auth.uid()::text = (storage.foldername(name))[1]);
-- Política de actualización/borrado propio:
--   create policy "Owner update/delete" on storage.objects for update, delete to authenticated using (bucket_id = 'evidencias-lectura' and auth.uid()::text = (storage.foldername(name))[1]);