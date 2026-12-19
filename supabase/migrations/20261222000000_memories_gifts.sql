-- Gift Memory — Aşama 2: anılar, hediye listeleri, verilen hediye geçmişi
-- Tablolar ilk migration'da var; burada ilişkiler ve alanlar tamamlanır.

-- ---------------------------------------------------------------
-- Hediye listesi ürünleri: not alanı ve sahiplik için bileşik anahtar
-- ---------------------------------------------------------------
alter table public.gift_list_items
  add column note text check (char_length(note) <= 500),
  add column updated_at timestamptz not null default now(),
  add constraint gift_list_items_id_user_key unique (id, user_id);
create trigger gift_list_items_updated_at before update on public.gift_list_items
  for each row execute function public.set_updated_at();

create index gift_lists_person_idx on public.gift_lists (person_id);
alter table public.gift_lists
  add constraint gift_lists_budget_currency check (budget is null or currency is not null);

-- ---------------------------------------------------------------
-- Verilen hediyeler: özel güne bağlantı, puan, listeden aktarım
-- ---------------------------------------------------------------
alter table public.gifts_given
  add column occasion_id uuid,
  add column rating smallint check (rating between 1 and 5),
  add column source_list_item_id uuid,
  add column updated_at timestamptz not null default now(),
  add constraint gifts_given_price_currency check (price is null or currency is not null),
  -- Aynı liste ürünü geçmişe yalnızca bir kez aktarılabilir
  add constraint gifts_given_source_item_key unique (source_list_item_id);

-- Özel gün veya liste ürünü silinirse hediye kaydı kalır, yalnızca bağlantı kopar.
alter table public.gifts_given add foreign key (occasion_id, user_id)
  references public.occasions (id, user_id) on delete set null (occasion_id);
alter table public.gifts_given add foreign key (source_list_item_id, user_id)
  references public.gift_list_items (id, user_id) on delete set null (source_list_item_id);

create index gifts_given_occasion_idx on public.gifts_given (occasion_id);
create trigger gifts_given_updated_at before update on public.gifts_given
  for each row execute function public.set_updated_at();
