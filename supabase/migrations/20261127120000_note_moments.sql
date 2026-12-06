begin;

alter table public.notes drop constraint notes_kind_check;
alter table public.notes add constraint notes_kind_check
  check (kind in ('note', 'idea', 'link', 'moment'));
alter table public.notes add constraint notes_moment_date_check
  check (kind <> 'moment' or note_date is not null);

commit;
