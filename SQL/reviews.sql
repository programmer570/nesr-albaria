-- ⭐ تقييمات المنتجات — نُنفّذه فور التفعيل
create table if not exists public.product_reviews (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products(id) on delete cascade,
  user_id uuid,
  user_name text default 'عميل',
  rating int not null check (rating between 1 and 5),
  comment text default '',
  is_visible boolean default true,
  created_at timestamptz default now()
);
alter table public.product_reviews enable row level security;
create policy "reviews visible" on public.product_reviews for select using (is_visible = true);
create policy "auth can review" on public.product_reviews for insert with check (auth.role() = 'authenticated');
