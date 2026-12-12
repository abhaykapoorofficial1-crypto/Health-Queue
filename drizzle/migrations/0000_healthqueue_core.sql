
create type public.app_role as enum ('staff');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "read own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- first account becomes staff
create or replace function public.handle_new_staff_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'staff') then
    insert into public.user_roles(user_id, role) values (new.id, 'staff');
  end if;
  return new;
end $$;
create trigger on_auth_user_created_staff after insert on auth.users
for each row execute function public.handle_new_staff_user();

create table public.app_settings (
  id int primary key default 1 check (id = 1),
  hospital_name text not null default 'City Care Hospital',
  doctor_name text not null default 'Dr. Ananya Sharma',
  timezone text not null default 'Asia/Kolkata',
  updated_at timestamptz not null default now()
);
insert into public.app_settings default values;

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  start_time time not null,
  end_time time not null,
  fallback_average_minutes numeric not null check (fallback_average_minutes > 0),
  sort_order int not null default 0
);
insert into public.shifts(name, start_time, end_time, fallback_average_minutes, sort_order) values
 ('Morning', '08:00', '14:00', 10, 1),
 ('Afternoon', '14:00', '20:00', 10, 2);

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mobile text not null,
  created_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique,
  tracking_secret text not null,
  patient_id uuid not null references public.patients(id),
  original_token int not null,
  appointment_date date not null,
  registration_type text not null check (registration_type in ('online','walkin')),
  booking_timestamp timestamptz not null default now(),
  check_in_status text not null check (check_in_status in ('not_checked_in','checked_in')),
  check_in_timestamp timestamptz,
  current_status text not null default 'waiting'
    check (current_status in ('waiting','in_consultation','completed','skipped')),
  unique (appointment_date, original_token)
);
create index on public.bookings(patient_id);

create table public.queue_entries (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id),
  queue_date date not null,
  queue_token int not null,
  is_rejoin boolean not null default false,
  queue_entry_timestamp timestamptz not null default clock_timestamp(),
  queue_status text not null default 'waiting'
    check (queue_status in ('waiting','in_consultation','completed','skipped')),
  skipped_at timestamptz,
  rejoined_at timestamptz,
  unique (queue_date, queue_token)
);
create index on public.queue_entries(booking_id);
create index on public.queue_entries(queue_date, queue_entry_timestamp);
create unique index queue_one_active_per_booking on public.queue_entries(booking_id)
  where queue_status in ('waiting','in_consultation');

create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id),
  queue_entry_id uuid not null unique references public.queue_entries(id),
  shift_id uuid not null references public.shifts(id),
  start_timestamp timestamptz not null,
  end_timestamp timestamptz,
  actual_duration_minutes numeric,
  consultation_status text not null default 'in_progress' check (consultation_status in ('in_progress','completed'))
);
create index on public.consultations(booking_id);
create index on public.consultations(shift_id, end_timestamp desc);
create unique index one_consultation_running on public.consultations((true)) where consultation_status = 'in_progress';

-- staff-only direct access
do $$ declare t text; begin
  foreach t in array array['app_settings','shifts','patients','bookings','queue_entries','consultations'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select public.has_role((select auth.uid()), ''staff'')))', t);
  end loop;
end $$;

-- ===== helpers =====
create or replace function public.hq_tz() returns text language sql stable security definer set search_path = public as
$$ select timezone from app_settings where id = 1 $$;

create or replace function public.hq_today() returns date language sql stable security definer set search_path = public as
$$ select (now() at time zone public.hq_tz())::date $$;

create or replace function public.hq_shift_at(_ts timestamptz) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select id from shifts where (_ts at time zone public.hq_tz())::time >= start_time
       and (_ts at time zone public.hq_tz())::time < end_time order by sort_order limit 1),
    (select id from shifts order by case when (_ts at time zone public.hq_tz())::time < start_time then 0 else 1 end, sort_order limit 1))
$$;

-- rolling average of last 5 completed consultations in shift, else shift fallback
create or replace function public.hq_shift_average(_shift uuid) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(
    (select avg(d) from (select actual_duration_minutes d from consultations
       where shift_id = _shift and consultation_status = 'completed'
       order by end_timestamp desc limit 5) x),
    (select fallback_average_minutes from shifts where id = _shift))
$$;

-- single source of truth for queue estimates on a date
create or replace function public.hq_queue_estimates(_date date)
returns table(entry_id uuid, patients_ahead int, eta_minutes int, average_minutes numeric)
language plpgsql stable security definer set search_path = public as $$
declare avg_min numeric; remaining numeric := 0; c record;
begin
  avg_min := public.hq_shift_average(public.hq_shift_at(now()));
  select co.start_timestamp into c from consultations co join queue_entries q on q.id = co.queue_entry_id
    where co.consultation_status = 'in_progress' and q.queue_date = _date limit 1;
  if found then
    remaining := greatest(avg_min - extract(epoch from now() - c.start_timestamp)/60.0, 0);
  end if;
  return query
    select q.id,
      (row_number() over (order by q.queue_entry_timestamp, q.id) - 1)::int,
      round(remaining + (row_number() over (order by q.queue_entry_timestamp, q.id) - 1) * avg_min)::int,
      round(avg_min, 2)
    from queue_entries q where q.queue_date = _date and q.queue_status = 'waiting';
end $$;

create or replace function public.hq_require_staff() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'staff') then
    raise exception 'Only authorized hospital staff can do this.';
  end if;
end $$;

create or replace function public.hq_validate_patient(_name text, _mobile text) returns void language plpgsql immutable as $$
begin
  if coalesce(btrim(_name),'') = '' then raise exception 'Please enter the patient''s full name.'; end if;
  if length(btrim(_name)) > 100 then raise exception 'Name is too long.'; end if;
  if _mobile !~ '^[6-9][0-9]{9}$' then raise exception 'Please enter a valid 10-digit mobile number.'; end if;
end $$;

create or replace function public.hq_create_booking(_name text, _mobile text, _date date, _type text)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare pid uuid; tok int; code text; b bookings;
begin
  perform pg_advisory_xact_lock(hashtext('healthqueue'));
  perform public.hq_validate_patient(_name, _mobile);
  if exists (select 1 from bookings bk join patients p on p.id = bk.patient_id
             where p.mobile = _mobile and bk.appointment_date = _date and bk.current_status in ('waiting','in_consultation')) then
    raise exception 'This mobile number already has an active booking for that date.';
  end if;
  insert into patients(name, mobile) values (btrim(_name), _mobile) returning id into pid;
  select coalesce(max(queue_token),0)+1 into tok from queue_entries where queue_date = _date;
  loop
    code := 'HQ-' || upper(substr(md5(random()::text || clock_timestamp()::text),1,6));
    exit when not exists (select 1 from bookings where booking_code = code);
  end loop;
  insert into bookings(booking_code, tracking_secret, patient_id, original_token, appointment_date, registration_type,
                       check_in_status, check_in_timestamp)
  values (code, md5(random()::text || clock_timestamp()::text) || md5(random()::text), pid, tok, _date, _type,
          case when _type='walkin' then 'checked_in' else 'not_checked_in' end,
          case when _type='walkin' then now() end)
  returning * into b;
  insert into queue_entries(booking_id, queue_date, queue_token) values (b.id, _date, tok);
  return b;
end $$;
revoke execute on function public.hq_create_booking(text,text,date,text) from public, anon, authenticated;

-- ===== public API =====
create or replace function public.create_online_booking(_name text, _mobile text, _date date)
returns json language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  if _date is null or _date < public.hq_today() or _date > public.hq_today() + 30 then
    raise exception 'Please choose an appointment date between today and the next 30 days.';
  end if;
  b := public.hq_create_booking(_name, _mobile, _date, 'online');
  return json_build_object('booking_code', b.booking_code, 'tracking_secret', b.tracking_secret);
end $$;
grant execute on function public.create_online_booking(text,text,date) to anon, authenticated;

-- patient sees only their own booking; key is tracking secret or registered mobile
create or replace function public.get_tracking(_code text, _key text)
returns json language plpgsql stable security definer set search_path = public as $$
declare b record; q record; e record; s app_settings;
begin
  select bk.*, p.name, p.mobile into b from bookings bk join patients p on p.id = bk.patient_id
   where bk.booking_code = upper(btrim(_code));
  if not found or (b.tracking_secret <> _key and b.mobile <> btrim(_key)) then
    raise exception 'We couldn''t find a booking with those details. Please check your Booking ID and mobile number.';
  end if;
  select * into s from app_settings where id = 1;
  select * into q from queue_entries where booking_id = b.id order by queue_entry_timestamp desc limit 1;
  select * into e from public.hq_queue_estimates(q.queue_date) where entry_id = q.id;
  return json_build_object(
    'hospital_name', s.hospital_name, 'doctor_name', s.doctor_name, 'timezone', s.timezone,
    'name', b.name, 'booking_code', b.booking_code, 'tracking_secret', b.tracking_secret,
    'original_token', b.original_token, 'current_token', q.queue_token, 'is_rejoin', q.is_rejoin,
    'appointment_date', b.appointment_date, 'registration_type', b.registration_type,
    'check_in_status', b.check_in_status, 'check_in_timestamp', b.check_in_timestamp,
    'status', q.queue_status, 'patients_ahead', e.patients_ahead, 'eta_minutes', e.eta_minutes,
    'server_time', now());
end $$;
grant execute on function public.get_tracking(text,text) to anon, authenticated;

-- ===== staff API =====
create or replace function public.staff_dashboard(_date date default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare d date; sh uuid; res json;
begin
  perform public.hq_require_staff();
  d := coalesce(_date, public.hq_today());
  sh := public.hq_shift_at(now());
  select json_build_object(
    'date', d, 'server_time', now(),
    'settings', (select row_to_json(a) from app_settings a where id = 1),
    'current_shift', (select json_build_object('id', id, 'name', name, 'average', round(public.hq_shift_average(id),2),
        'sample_count', (select count(*) from (select 1 from consultations where shift_id = s.id and consultation_status='completed' limit 5) z))
        from shifts s where id = sh),
    'shifts', (select json_agg(json_build_object('id', id, 'name', name, 'start_time', start_time, 'end_time', end_time,
        'fallback_average_minutes', fallback_average_minutes, 'average', round(public.hq_shift_average(id),2),
        'sample_count', (select count(*) from (select 1 from consultations where shift_id = s.id and consultation_status='completed' limit 5) z)) order by sort_order) from shifts s),
    'entries', coalesce((select json_agg(json_build_object(
        'entry_id', q.id, 'queue_token', q.queue_token, 'original_token', bk.original_token, 'is_rejoin', q.is_rejoin,
        'name', p.name, 'mobile', p.mobile, 'booking_code', bk.booking_code, 'registration_type', bk.registration_type,
        'booking_timestamp', bk.booking_timestamp, 'queue_entry_timestamp', q.queue_entry_timestamp,
        'check_in_status', bk.check_in_status, 'status', q.queue_status, 'skipped_at', q.skipped_at, 'rejoined_at', q.rejoined_at,
        'patients_ahead', e.patients_ahead, 'eta_minutes', e.eta_minutes,
        'consultation_start', (select start_timestamp from consultations where queue_entry_id = q.id))
        order by case q.queue_status when 'in_consultation' then 0 when 'waiting' then 1 when 'skipped' then 2 else 3 end, q.queue_entry_timestamp)
      from queue_entries q join bookings bk on bk.id = q.booking_id join patients p on p.id = bk.patient_id
      left join public.hq_queue_estimates(d) e on e.entry_id = q.id
      where q.queue_date = d), '[]'::json),
    'history', coalesce((select json_agg(json_build_object('token', q.queue_token, 'registration_type', bk.registration_type,
        'start', c.start_timestamp, 'end', c.end_timestamp, 'duration', c.actual_duration_minutes, 'shift', s.name) order by c.end_timestamp desc)
      from (select * from consultations where consultation_status='completed' order by end_timestamp desc limit 30) c
      join queue_entries q on q.id = c.queue_entry_id join bookings bk on bk.id = c.booking_id join shifts s on s.id = c.shift_id), '[]'::json)
  ) into res;
  return res;
end $$;

create or replace function public.staff_add_walkin(_name text, _mobile text)
returns json language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  perform public.hq_require_staff();
  b := public.hq_create_booking(_name, _mobile, public.hq_today(), 'walkin');
  return json_build_object('booking_code', b.booking_code, 'token', b.original_token);
end $$;

create or replace function public.staff_check_in(_code text)
returns json language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  perform public.hq_require_staff();
  perform pg_advisory_xact_lock(hashtext('healthqueue'));
  select * into b from bookings where booking_code = upper(btrim(_code)) for update;
  if not found then raise exception 'No booking found with Booking ID %.', upper(btrim(_code)); end if;
  if b.check_in_status = 'checked_in' then raise exception 'Booking % is already checked in.', b.booking_code; end if;
  if b.current_status = 'skipped' then raise exception 'This patient was skipped. Use Rejoin Queue instead.'; end if;
  if b.current_status = 'completed' then raise exception 'This consultation is already completed.'; end if;
  update bookings set check_in_status = 'checked_in', check_in_timestamp = now() where id = b.id;
  return json_build_object('booking_code', b.booking_code);
end $$;

create or replace function public.staff_start_consultation(_entry uuid)
returns json language plpgsql security definer set search_path = public as $$
declare q queue_entries; b bookings;
begin
  perform public.hq_require_staff();
  perform pg_advisory_xact_lock(hashtext('healthqueue'));
  if exists (select 1 from consultations where consultation_status = 'in_progress') then
    raise exception 'The doctor is already consulting another patient. Complete that consultation first.';
  end if;
  select * into q from queue_entries where id = _entry for update;
  if not found then raise exception 'Queue entry not found.'; end if;
  if q.queue_status <> 'waiting' then raise exception 'Only waiting patients can be called in.'; end if;
  select * into b from bookings where id = q.booking_id;
  if b.check_in_status <> 'checked_in' then
    raise exception 'Patient % has not checked in. Confirm check-in or skip them.', b.booking_code;
  end if;
  update queue_entries set queue_status = 'in_consultation' where id = q.id;
  update bookings set current_status = 'in_consultation' where id = b.id;
  insert into consultations(booking_id, queue_entry_id, shift_id, start_timestamp)
    values (b.id, q.id, public.hq_shift_at(now()), now());
  return json_build_object('token', q.queue_token);
end $$;

create or replace function public.staff_complete_consultation(_entry uuid)
returns json language plpgsql security definer set search_path = public as $$
declare c consultations; dur numeric;
begin
  perform public.hq_require_staff();
  perform pg_advisory_xact_lock(hashtext('healthqueue'));
  select * into c from consultations where queue_entry_id = _entry for update;
  if not found then raise exception 'This patient has no consultation in progress.'; end if;
  if c.consultation_status = 'completed' then raise exception 'This consultation was already completed.'; end if;
  dur := round(greatest(extract(epoch from now() - c.start_timestamp)/60.0, 0)::numeric, 2);
  update consultations set end_timestamp = now(), actual_duration_minutes = dur, consultation_status = 'completed' where id = c.id;
  update queue_entries set queue_status = 'completed' where id = _entry;
  update bookings set current_status = 'completed' where id = c.booking_id;
  return json_build_object('duration', dur);
end $$;

create or replace function public.staff_skip(_entry uuid)
returns json language plpgsql security definer set search_path = public as $$
declare q queue_entries;
begin
  perform public.hq_require_staff();
  perform pg_advisory_xact_lock(hashtext('healthqueue'));
  select * into q from queue_entries where id = _entry for update;
  if not found then raise exception 'Queue entry not found.'; end if;
  if q.queue_status <> 'waiting' then raise exception 'Only waiting patients can be skipped.'; end if;
  update queue_entries set queue_status = 'skipped', skipped_at = now() where id = q.id;
  update bookings set current_status = 'skipped', check_in_status = 'not_checked_in' where id = q.booking_id;
  return json_build_object('token', q.queue_token);
end $$;

create or replace function public.staff_rejoin(_code text)
returns json language plpgsql security definer set search_path = public as $$
declare b bookings; q queue_entries; tok int;
begin
  perform public.hq_require_staff();
  perform pg_advisory_xact_lock(hashtext('healthqueue'));
  select * into b from bookings where booking_code = upper(btrim(_code)) for update;
  if not found then raise exception 'No booking found with Booking ID %.', upper(btrim(_code)); end if;
  if b.current_status in ('waiting','in_consultation') then raise exception 'This patient is already in the active queue.'; end if;
  if b.current_status = 'completed' then raise exception 'This consultation is already completed.'; end if;
  select * into q from queue_entries where booking_id = b.id order by queue_entry_timestamp desc limit 1;
  select coalesce(max(queue_token),0)+1 into tok from queue_entries where queue_date = q.queue_date;
  insert into queue_entries(booking_id, queue_date, queue_token, is_rejoin, rejoined_at)
    values (b.id, q.queue_date, tok, true, now());
  update bookings set current_status = 'waiting', check_in_status = 'checked_in', check_in_timestamp = now() where id = b.id;
  return json_build_object('token', tok);
end $$;

create or replace function public.staff_update_settings(_hospital text, _doctor text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.hq_require_staff();
  if coalesce(btrim(_hospital),'') = '' or coalesce(btrim(_doctor),'') = '' then raise exception 'Names cannot be empty.'; end if;
  update app_settings set hospital_name = btrim(_hospital), doctor_name = btrim(_doctor), updated_at = now() where id = 1;
end $$;

create or replace function public.staff_update_shift(_id uuid, _start time, _end time, _fallback numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.hq_require_staff();
  if _start >= _end then raise exception 'Shift start must be before its end.'; end if;
  if _fallback is null or _fallback <= 0 or _fallback > 240 then raise exception 'Default average must be between 1 and 240 minutes.'; end if;
  update shifts set start_time = _start, end_time = _end, fallback_average_minutes = _fallback where id = _id;
  if not found then raise exception 'Shift not found.'; end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['staff_dashboard(date)','staff_add_walkin(text,text)','staff_check_in(text)',
    'staff_start_consultation(uuid)','staff_complete_consultation(uuid)','staff_skip(uuid)','staff_rejoin(text)',
    'staff_update_settings(text,text)','staff_update_shift(uuid,time,time,numeric)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke execute on function public.hq_queue_estimates(date) from public, anon, authenticated;
revoke execute on function public.hq_require_staff() from public, anon;
