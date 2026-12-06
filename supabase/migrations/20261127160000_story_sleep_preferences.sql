begin;

alter table public.user_preferences
  drop constraint user_preferences_story_step_check,
  add constraint user_preferences_story_step_check
    check (story_step is null or story_step in (0, 1, 2, 3, 4, 5, 6)),
  add column preferred_sleep_time time without time zone,
  add column preferred_wake_time time without time zone;

comment on column public.user_preferences.story_step is
  'Null means no explicit setup; 0-2, 4 and 6 are in progress. 3 and 5 are historical partial completions.';
comment on column public.user_preferences.preferred_sleep_time is
  'Optional preferred bedtime, not a sleep record or a notification.';
comment on column public.user_preferences.preferred_wake_time is
  'Optional preferred waking time, not a sleep record or a notification.';

commit;
