-- Gift Memory — başlangıç şeması
-- Her tablo kullanıcıya aittir ve Row Level Security ile yalnızca sahibine açıktır.


-- Ortak: updated_at otomatik güncelleme
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------
-- Kullanıcı profili (auth.users ile 1-1)
-- ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  language text not null default 'tr' check (language in ('tr', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Yeni kullanıcı kaydolunca profil satırı oluştur
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, language)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80),
    case when new.raw_user_meta_data ->> 'language' = 'en' then 'en' else 'tr' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Kişi profilleri
-- ---------------------------------------------------------------
create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  relationship text not null default 'other'
    check (relationship in ('partner', 'family', 'friend', 'colleague', 'other')),
  birthday date,
  interests text[] not null default '{}',
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index people_user_id_idx on public.people (user_id);
create trigger people_updated_at before update on public.people
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- Kişisel hafıza / notlar
-- ---------------------------------------------------------------
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id uuid not null,
  body text not null check (char_length(body) between 1 and 4000),
  happened_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index memories_person_idx on public.memories (person_id);
create trigger memories_updated_at before update on public.memories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- Beğenilen ürünler
-- ---------------------------------------------------------------
create table public.liked_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  url text check (url ~* '^https?://'),
  price numeric(12, 2) check (price >= 0),
  currency text check (char_length(currency) = 3),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index liked_items_person_idx on public.liked_items (person_id);

-- ---------------------------------------------------------------
-- Hediye listeleri
-- ---------------------------------------------------------------
create table public.gift_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id uuid,
  title text not null check (char_length(title) between 1 and 120),
  budget numeric(12, 2) check (budget >= 0),
  currency text check (char_length(currency) = 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create trigger gift_lists_updated_at before update on public.gift_lists
  for each row execute function public.set_updated_at();

create table public.gift_list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  list_id uuid not null,
  title text not null check (char_length(title) between 1 and 200),
  url text check (url ~* '^https?://'),
  price numeric(12, 2) check (price >= 0),
  is_purchased boolean not null default false,
  created_at timestamptz not null default now()
);
create index gift_list_items_list_idx on public.gift_list_items (list_id);

-- ---------------------------------------------------------------
-- Verilen hediye geçmişi
-- ---------------------------------------------------------------
create table public.gifts_given (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id uuid not null,
  title text not null check (char_length(title) between 1 and 200),
  occasion text check (char_length(occasion) <= 80),
  given_on date,
  price numeric(12, 2) check (price >= 0),
  currency text check (char_length(currency) = 3),
  reaction text check (char_length(reaction) <= 1000),
  created_at timestamptz not null default now()
);
create index gifts_given_person_idx on public.gifts_given (person_id);

-- ---------------------------------------------------------------
-- Özel günler ve hatırlatmalar
-- ---------------------------------------------------------------
create table public.occasions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id uuid,
  kind text not null default 'custom'
    check (kind in ('birthday', 'anniversary', 'holiday', 'custom')),
  title text not null check (char_length(title) between 1 and 120),
  date date not null,
  repeats_yearly boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index occasions_user_date_idx on public.occasions (user_id, date);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occasion_id uuid not null,
  days_before integer not null default 7 check (days_before between 0 and 90),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Abonelik durumu (yalnızca sunucu/webhook yazar; istemci okur)
-- ---------------------------------------------------------------
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tier text not null default 'free' check (tier in ('free', 'premium')),
  provider text,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.people enable row level security;
alter table public.memories enable row level security;
alter table public.liked_items enable row level security;
alter table public.gift_lists enable row level security;
alter table public.gift_list_items enable row level security;
alter table public.gifts_given enable row level security;
alter table public.occasions enable row level security;
alter table public.reminders enable row level security;
alter table public.subscriptions enable row level security;

-- ---------------------------------------------------------------
-- Sahiplik bütünlüğü: bağlı kayıt, aynı kullanıcının kişisine/listesine ait olmalı
-- ---------------------------------------------------------------
alter table public.memories add foreign key (person_id, user_id)
  references public.people (id, user_id) on delete cascade;
alter table public.liked_items add foreign key (person_id, user_id)
  references public.people (id, user_id) on delete cascade;
alter table public.gifts_given add foreign key (person_id, user_id)
  references public.people (id, user_id) on delete cascade;
alter table public.occasions add foreign key (person_id, user_id)
  references public.people (id, user_id) on delete cascade;
alter table public.gift_lists add foreign key (person_id, user_id)
  references public.people (id, user_id) on delete set null (person_id);
alter table public.gift_list_items add foreign key (list_id, user_id)
  references public.gift_lists (id, user_id) on delete cascade;
alter table public.reminders add foreign key (occasion_id, user_id)
  references public.occasions (id, user_id) on delete cascade;

create policy "profiles: sahibi okur" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: sahibi günceller" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Sahip-tabanlı tam erişim politikaları
do $$
declare t text;
begin
  foreach t in array array['people', 'memories', 'liked_items', 'gift_lists', 'gift_list_items',
                           'gifts_given', 'occasions', 'reminders']
  loop
    execute format(
      'create policy "%1$s: sahibi tam erişim" on public.%1$I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

create policy "subscriptions: sahibi okur" on public.subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
