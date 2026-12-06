begin;

alter table public.user_preferences
  drop constraint user_preferences_story_step_check,
  add constraint user_preferences_story_step_check
    check (story_step is null or story_step in (0, 1, 2, 3, 4, 5, 6, 7));

comment on column public.user_preferences.story_step is
  'Null means no explicit setup; 0-2, 4, 6 and 7 are in progress (7 awaits welcome confirmation). 3 and 5 are historical partial completions.';

commit;
