begin;

-- Extend the existing consent-protected prayer log to daily voluntary worship and adhkar.
-- fard_units/target_fard hold the performed/target units for these extra keys
-- (rak'ahs for duha, witr and qiyam; 1 = completed for adhkar).
alter table public.prayer_records
  drop constraint prayer_records_prayer_key_check,
  add constraint prayer_records_prayer_key_check check (prayer_key in (
    'fajr', 'dhuhr', 'asr', 'maghrib', 'isha',
    'duha', 'witr', 'qiyam', 'adhkar_morning', 'adhkar_evening'
  ));

commit;
