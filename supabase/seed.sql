-- Local development data only (run by `supabase db reset`). Never run this on production.

update public.family set name = 'The Rao Family', join_code = 'local-dev';

insert into public.people (id, full_name, nickname, headline, bio, birth_year, death_year, location_name, lat, lng) values
  ('00000000-0000-0000-0000-000000000001', 'Venkat Rao', 'Thatha', 'Retired schoolteacher', 'Taught mathematics for 38 years. Still corrects everyone''s arithmetic at dinner.', 1938, null, 'Vijayawada, Andhra Pradesh, India', 16.51, 80.65),
  ('00000000-0000-0000-0000-000000000002', 'Lakshmi Rao', 'Ammamma', 'Keeper of the recipes', 'Makes the best pulihora in the family. Loves gardening and old Telugu films.', 1942, null, 'Vijayawada, Andhra Pradesh, India', 16.51, 80.65),
  ('00000000-0000-0000-0000-000000000003', 'Ravi Rao', null, 'Civil engineer', 'Builds bridges, literally. Weekend cricket captain.', 1965, null, 'Hyderabad, Telangana, India', 17.36, 78.47),
  ('00000000-0000-0000-0000-000000000004', 'Padma Rao', null, 'Pediatrician', 'Runs a children''s clinic. Grows mangoes on the terrace.', 1968, null, 'Hyderabad, Telangana, India', 17.36, 78.47),
  ('00000000-0000-0000-0000-000000000005', 'Sunita Iyer', 'Sunny', 'Software architect', 'Moved to the Bay Area in 1995. Hikes every weekend.', 1970, null, 'San Jose, California, United States', 37.34, -121.89),
  ('00000000-0000-0000-0000-000000000006', 'Arjun Iyer', null, 'Product manager', 'Coffee snob and amateur astronomer.', 1969, null, 'San Jose, California, United States', 37.34, -121.89),
  ('00000000-0000-0000-0000-000000000007', 'Kiran Rao', null, 'Restaurant owner', 'Runs a South Indian cafe in London. Ask about the dosa.', 1973, null, 'London, England, United Kingdom', 51.51, -0.13),
  ('00000000-0000-0000-0000-000000000008', 'Anika Rao', null, 'Medical student', 'Third year at AIIMS. Plays the veena.', 1996, null, 'New Delhi, Delhi, India', 28.61, 77.21),
  ('00000000-0000-0000-0000-000000000009', 'Rohan Rao', null, 'Data scientist', 'Into climbing, board games, and bad puns.', 1999, null, 'Toronto, Ontario, Canada', 43.65, -79.38),
  ('00000000-0000-0000-0000-000000000010', 'Maya Iyer', null, 'Architecture student', 'Sketches buildings everywhere she travels.', 2001, null, 'Melbourne, Victoria, Australia', -37.81, 144.96),
  ('00000000-0000-0000-0000-000000000011', 'Dev Iyer', null, 'High school senior', 'Robotics team lead. Wants to study aerospace.', 2008, null, 'San Jose, California, United States', 37.34, -121.89),
  ('00000000-0000-0000-0000-000000000012', 'Emma Clarke', null, 'Teacher', 'Primary school teacher and marathon runner.', 1975, null, 'London, England, United Kingdom', 51.51, -0.13),
  ('00000000-0000-0000-0000-000000000013', 'Leo Rao', null, 'Footballer in training', 'Supports Arsenal. Loves his grandmother''s cooking.', 2010, null, 'London, England, United Kingdom', 51.51, -0.13),
  ('00000000-0000-0000-0000-000000000014', 'Sam Okafor', null, 'Nurse', 'Works in the ICU. Brilliant cook.', 1997, null, 'Toronto, Ontario, Canada', 43.65, -79.38);

insert into public.relationships (kind, person_a, person_b) values
  ('partner', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'),
  ('parent', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003'),
  ('parent', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003'),
  ('parent', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005'),
  ('parent', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000005'),
  ('parent', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000007'),
  ('parent', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000007'),
  ('partner', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004'),
  ('partner', '00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006'),
  ('partner', '00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000012'),
  ('parent', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000008'),
  ('parent', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000008'),
  ('parent', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000009'),
  ('parent', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000009'),
  ('parent', '00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000010'),
  ('parent', '00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000010'),
  ('parent', '00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000011'),
  ('parent', '00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000011'),
  ('parent', '00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000013'),
  ('parent', '00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000013'),
  ('partner', '00000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000014');

-- A few full birthdays; the rest have only a year, like most real ancestors.
update public.people set birth_month = 3, birth_day = 14 where id = '00000000-0000-0000-0000-000000000002';
update public.people set birth_month = 8, birth_day = 2 where id = '00000000-0000-0000-0000-000000000005';
update public.people set birth_month = 11, birth_day = 23 where id = '00000000-0000-0000-0000-000000000009';
update public.people set birth_month = 6, deceased = true, death_year = 2015 where id = '00000000-0000-0000-0000-000000000001';

-- Two birthdays that are always close to whenever the database was last reset, so the
-- birthdays list has something in it during local testing.
update public.people set birth_month = extract(month from current_date)::int, birth_day = extract(day from current_date)::int
  where id = '00000000-0000-0000-0000-000000000008';
update public.people set birth_month = extract(month from current_date + 3)::int, birth_day = extract(day from current_date + 3)::int
  where id = '00000000-0000-0000-0000-000000000011';
