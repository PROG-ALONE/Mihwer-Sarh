begin;

alter table public.shopping_items
  add column unit_price numeric(14,2),
  add column price_currency text,
  add constraint shopping_items_price_valid check (
    (unit_price is null and price_currency is null)
    or (unit_price is not null and unit_price >= 0
      and price_currency is not null and price_currency ~ '^[A-Z]{3}$')
  );

commit;
