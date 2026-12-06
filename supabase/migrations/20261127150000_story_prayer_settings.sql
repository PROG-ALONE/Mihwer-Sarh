begin;

alter table public.user_preferences
  drop constraint user_preferences_story_step_check,
  add constraint user_preferences_story_step_check
    check (story_step is null or story_step in (0, 1, 2, 3, 4, 5)),
  add column prayer_city text check (prayer_city is null or length(trim(prayer_city)) between 1 and 100),
  add column prayer_country text check (prayer_country is null or length(trim(prayer_country)) between 1 and 100),
  add column prayer_fajr_adjustment smallint not null default 0 check (prayer_fajr_adjustment between -120 and 120),
  add column prayer_sunrise_adjustment smallint not null default 0 check (prayer_sunrise_adjustment between -120 and 120),
  add column prayer_dhuhr_adjustment smallint not null default 0 check (prayer_dhuhr_adjustment between -120 and 120),
  add column prayer_asr_adjustment smallint not null default 0 check (prayer_asr_adjustment between -120 and 120),
  add column prayer_maghrib_adjustment smallint not null default 0 check (prayer_maghrib_adjustment between -120 and 120),
  add column prayer_isha_adjustment smallint not null default 0 check (prayer_isha_adjustment between -120 and 120),
  add constraint prayer_city_country_pair check ((prayer_city is null) = (prayer_country is null));

comment on column public.user_preferences.story_step is
  'Null means no explicit setup; 0-2 and 4 are in progress. 3 is the previous basic setup completion, 5 completes the current partial setup.';

commit;
