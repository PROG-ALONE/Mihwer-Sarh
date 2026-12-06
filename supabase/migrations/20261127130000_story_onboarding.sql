begin;

alter table public.user_preferences
  add column story_display_name text
    check (story_display_name is null or length(trim(story_display_name)) between 1 and 80),
  add column story_step smallint
    check (story_step is null or story_step between 0 and 3);

comment on column public.user_preferences.story_step is
  'Null denotes no explicit story setup; 0-2 are in progress and 3 is completed.';

commit;
