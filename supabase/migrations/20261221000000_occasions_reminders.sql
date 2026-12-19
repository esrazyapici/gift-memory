-- Gift Memory — çoklu özel gün, ilgi alanları, bildirim ve hatırlatma altyapısı
--
-- Değişiklikler:
--   * occasions: kişiye bağlı, açıklama, tekrar sıklığı ve hatırlatma günleri
--   * people.birthday → occasions (kind = 'birthday') taşınır, sütun kaldırılır
--   * reminders tablosu kaldırılır (hatırlatmalar occasions.reminder_days içinde)
--   * profiles: saat dilimi ve bildirim tercihleri
--   * notifications (uygulama içi), notification_log (tekrar göndermeyi önler)
--   * push_tokens (iOS/Android, Expo push) ve web_push_subscriptions (tarayıcı)
--   * claim_due_reminders(): sunucu zamanlayıcısının çağırdığı, tekrarsız iş üreten fonksiyon

-- ---------------------------------------------------------------
-- Ortak: tekrar kuralına göre bir tarihin "özel gün" olup olmadığı
-- ---------------------------------------------------------------
create or replace function public.gm_last_day_of_month(p date)
returns int language sql immutable as $$
  select extract(day from (date_trunc('month', p) + interval '1 month - 1 day'))::int
$$;

-- p_date: özel günün asıl tarihi, p_target: kontrol edilen gün
-- yearly: 29 Şubat, artık olmayan yıllarda 28 Şubat'ta kutlanır
-- monthly: ayın günü, kısa aylarda ayın son gününe kayar
create or replace function public.gm_is_occurrence(p_date date, p_recurrence text, p_target date)
returns boolean language sql immutable as $$
  select case
    when p_target < p_date then false
    when p_recurrence = 'once' then p_target = p_date
    when p_recurrence = 'yearly' then
      extract(month from p_target) = extract(month from p_date)
      and extract(day from p_target) = least(extract(day from p_date), public.gm_last_day_of_month(p_target))
    when p_recurrence = 'monthly' then
      extract(day from p_target) = least(extract(day from p_date), public.gm_last_day_of_month(p_target))
    else false
  end
$$;

-- ---------------------------------------------------------------
-- profiles: saat dilimi ve bildirim tercihleri
-- ---------------------------------------------------------------
alter table public.profiles
  add column timezone text not null default 'UTC',
  add column notify_hour smallint not null default 9 check (notify_hour between 0 and 23),
  add column notifications_enabled boolean not null default true,
  add column default_reminder_days smallint[] not null default '{7,3,1,0}'
    check (default_reminder_days <@ array[0, 1, 3, 7, 14, 30]::smallint[]);

-- Geçersiz saat dilimi zamanlayıcıyı bozmasın
create or replace function public.validate_profile_timezone()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'invalid timezone: %', new.timezone using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger profiles_validate_timezone before insert or update of timezone on public.profiles
  for each row execute function public.validate_profile_timezone();

-- ---------------------------------------------------------------
-- occasions: kişiye bağlı, çoklu özel gün
-- ---------------------------------------------------------------
drop table public.reminders;

alter table public.occasions drop constraint occasions_kind_check;
update public.occasions set kind = case kind when 'anniversary' then 'met_anniversary' when 'holiday' then 'custom' else kind end;

alter table public.occasions
  add column description text check (char_length(description) <= 1000),
  add column recurrence text not null default 'yearly' check (recurrence in ('yearly', 'monthly', 'once')),
  add column reminder_days smallint[] not null default '{7,3,1,0}'
    check (reminder_days <@ array[0, 1, 3, 7, 14, 30]::smallint[]),
  add column updated_at timestamptz not null default now(),
  add constraint occasions_kind_check check (kind in (
    'birthday', 'met_anniversary', 'wedding_anniversary', 'graduation', 'first_date', 'custom'));

update public.occasions set recurrence = case when repeats_yearly then 'yearly' else 'once' end;
alter table public.occasions drop column repeats_yearly;

-- Hazır türlerde ad boş bırakılabilir (uygulama dile göre gösterir); özel türde zorunlu
alter table public.occasions alter column title drop not null;
alter table public.occasions drop constraint occasions_title_check;
alter table public.occasions add constraint occasions_title_check check (
  (title is null and kind <> 'custom') or (title is not null and char_length(title) between 1 and 120));

-- Kişisiz özel gün kalmasın
delete from public.occasions where person_id is null;
alter table public.occasions alter column person_id set not null;

create index occasions_person_idx on public.occasions (person_id);
create trigger occasions_updated_at before update on public.occasions
  for each row execute function public.set_updated_at();

-- people.birthday → occasions
insert into public.occasions (user_id, person_id, kind, date, recurrence)
select user_id, id, 'birthday', birthday, 'yearly' from public.people where birthday is not null;
alter table public.people drop column birthday;

-- ---------------------------------------------------------------
-- people.interests: çoklu seçim (hazır anahtarlar + kullanıcı tanımlı)
-- ---------------------------------------------------------------
alter table public.people add constraint people_interests_check check (
  cardinality(interests) <= 30
  and array_position(interests, null) is null
  and coalesce(array_position(interests, ''), 0) = 0);
create index people_interests_idx on public.people using gin (interests);

-- ---------------------------------------------------------------
-- Uygulama içi bildirimler
-- ---------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  occasion_id uuid not null,
  person_id uuid not null,
  person_name text not null,
  occasion_kind text not null,
  occasion_title text,
  occurrence_date date not null,
  days_before smallint not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (occasion_id, user_id) references public.occasions (id, user_id) on delete cascade
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

-- Gönderim kaydı: aynı hatırlatma (özel gün + tarih + kaç gün önce) yalnızca bir kez üretilir
create table public.notification_log (
  occasion_id uuid not null references public.occasions (id) on delete cascade,
  occurrence_date date not null,
  days_before smallint not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (occasion_id, occurrence_date, days_before)
);

-- ---------------------------------------------------------------
-- Push kayıtları
-- ---------------------------------------------------------------
create table public.push_tokens (
  token text primary key check (char_length(token) <= 255),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

create table public.web_push_subscriptions (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index web_push_user_idx on public.web_push_subscriptions (user_id);

-- Bir cihaz başka kullanıcıya geçerse eski sahibin kaydı silinir (RLS bunu istemciye yaptırmaz)
create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now();
end;
$$;

create or replace function public.register_web_push(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  insert into public.web_push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh,
    auth = excluded.auth, last_seen_at = now();
end;
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.register_web_push(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.register_web_push(text, text, text) to authenticated;

-- ---------------------------------------------------------------
-- Zamanlayıcı: vadesi gelen hatırlatmaları tekrarsız olarak "talep eder"
-- Kullanıcının yerel saatiyle notify_hour'dan sonra, (bugün + N gün) bir özel gün ise üretilir.
-- notification_log birincil anahtarı sayesinde eşzamanlı çalışmalarda bile çift kayıt oluşmaz.
-- ---------------------------------------------------------------
create or replace function public.claim_due_reminders(p_now timestamptz default now())
returns table (
  notification_id uuid,
  user_id uuid,
  language text,
  person_id uuid,
  person_name text,
  occasion_id uuid,
  occasion_kind text,
  occasion_title text,
  occurrence_date date,
  days_before smallint
)
language sql security definer set search_path = '' as $$
  with due as (
    select o.id as occasion_id, o.user_id, o.kind, o.title, p.id as person_id, p.name as person_name,
           pr.language, d.days_before,
           ((p_now at time zone pr.timezone)::date + d.days_before) as occurrence_date
    from public.occasions o
    join public.people p on p.id = o.person_id
    join public.profiles pr on pr.id = o.user_id
    cross join lateral unnest(o.reminder_days) as d(days_before)
    where pr.notifications_enabled
      and extract(hour from (p_now at time zone pr.timezone)) >= pr.notify_hour
      and public.gm_is_occurrence(o.date, o.recurrence, (p_now at time zone pr.timezone)::date + d.days_before)
  ),
  claimed as (
    insert into public.notification_log (occasion_id, occurrence_date, days_before, user_id)
    select occasion_id, occurrence_date, days_before, user_id from due
    on conflict do nothing
    returning occasion_id, occurrence_date, days_before
  ),
  inserted as (
    insert into public.notifications (user_id, occasion_id, person_id, person_name, occasion_kind,
                                      occasion_title, occurrence_date, days_before)
    select d.user_id, d.occasion_id, d.person_id, d.person_name, d.kind, d.title, d.occurrence_date, d.days_before
    from due d
    join claimed c using (occasion_id, occurrence_date, days_before)
    returning id, user_id, person_id, person_name, occasion_id, occasion_kind, occasion_title,
              occurrence_date, days_before
  )
  select i.id, i.user_id, pr.language, i.person_id, i.person_name, i.occasion_id, i.occasion_kind,
         i.occasion_title, i.occurrence_date, i.days_before
  from inserted i
  join public.profiles pr on pr.id = i.user_id
$$;

revoke all on function public.claim_due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(timestamptz) to service_role;

-- ---------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------
alter table public.notifications enable row level security;
alter table public.notification_log enable row level security; -- politika yok: yalnızca sunucu
alter table public.push_tokens enable row level security;
alter table public.web_push_subscriptions enable row level security;

create policy "notifications: sahibi okur" on public.notifications
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "notifications: sahibi okundu işaretler" on public.notifications
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "notifications: sahibi siler" on public.notifications
  for delete to authenticated using ((select auth.uid()) = user_id);

-- İstemci bildirim üretemez, yalnızca read_at alanını güncelleyebilir
revoke insert, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "push_tokens: sahibi okur" on public.push_tokens
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "push_tokens: sahibi siler" on public.push_tokens
  for delete to authenticated using ((select auth.uid()) = user_id);
create policy "web_push: sahibi okur" on public.web_push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "web_push: sahibi siler" on public.web_push_subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------
-- Kayıtta saat dilimi de alınır (geçersizse UTC)
-- ---------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  tz text := new.raw_user_meta_data ->> 'timezone';
begin
  if tz is null or not exists (select 1 from pg_timezone_names where name = tz) then
    tz := 'UTC';
  end if;
  insert into public.profiles (id, display_name, language, timezone)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80),
    case when new.raw_user_meta_data ->> 'language' = 'en' then 'en' else 'tr' end,
    tz
  );
  return new;
end;
$$;
