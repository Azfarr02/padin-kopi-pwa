-- Optional regression test for Supabase SQL Editor (owner/development only).
-- Do not run during real customer ordering: takes a settings-row lock briefly.
-- Every test change is rolled back, even if an assertion fails.
begin;

do $$
declare
    v_friday date := date '2099-01-02';
    v_saturday date := date '2099-01-03';
    v_today date := (clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date;
    v_hours record;
    v_payload jsonb;
    v_key text := replace(gen_random_uuid()::text, '-', '')
        || replace(gen_random_uuid()::text, '-', '');
begin
    -- Defaults.
    delete from public.store_day_overrides
    where operating_date in (v_friday, v_saturday);

    select * into v_hours from public.get_effective_store_hours(v_friday);
    if v_hours.is_closed is distinct from true or v_hours.is_override then
        raise exception 'Friday should normally be closed';
    end if;

    select * into v_hours from public.get_effective_store_hours(v_saturday);
    if v_hours.is_closed or v_hours.opening_minute <> 690
       or v_hours.closing_minute <> 1050 or v_hours.is_override then
        raise exception 'Default hours must be 11:30-17:30';
    end if;

    -- Opening on Friday and ending just before midnight.
    insert into public.store_day_overrides
        (operating_date, is_closed, opening_minute, closing_minute)
    values (v_friday, false, 690, 1439);

    select * into v_hours from public.get_effective_store_hours(v_friday);
    if v_hours.is_closed or v_hours.closing_minute <> 1439
       or v_hours.is_override is distinct from true then
        raise exception 'Friday opening override was not applied';
    end if;

    select * into v_hours from public.get_effective_store_hours(v_saturday);
    if v_hours.is_override or v_hours.closing_minute <> 1050 then
        raise exception 'Friday override must not carry into Saturday';
    end if;

    -- No overnight schedule.
    begin
        update public.store_day_overrides
        set closing_minute = 60
        where operating_date = v_friday;
        raise exception 'Invalid overnight schedule was accepted';
    exception when check_violation then null;
    end;

    -- Today's emergency closure must override the default and block orders.
    update public.store_settings set accepting_orders = true where id = 1;

    insert into public.store_day_overrides
        (operating_date, is_closed, opening_minute, closing_minute)
    values (v_today, true, null, null)
    on conflict (operating_date) do update set
        is_closed = true, opening_minute = null, closing_minute = null;

    v_payload := public.get_store_availability();
    if v_payload->>'status' <> 'closed'
       or v_payload->'slots' <> '[]'::jsonb
       or v_payload->'hours'->'isClosed' <> 'true'::jsonb then
        raise exception 'Closed store availability is incorrect';
    end if;

    begin
        perform public.create_order(
            null::uuid, 'Store schedule test', '0123456789',
            v_today, 'asap', null::text, '[]'::jsonb, v_key, v_key
        );
        raise exception 'Expected STORE_CLOSED';
    exception when raise_exception then
        if sqlerrm <> 'STORE_CLOSED' then
            raise;
        end if;
    end;

    -- Test quarter-hour alignment after a non-quarter-hour opening.
    update public.store_day_overrides set
        is_closed = false, opening_minute = 7, closing_minute = 1439
    where operating_date = v_today;

    v_payload := public.get_store_availability();
    if v_payload->'hours'->>'closingMinute' <> '1439' then
        raise exception 'Today's extended schedule was not returned';
    end if;
    if exists (
        select 1
        from jsonb_array_elements(v_payload->'slots') as s(slot)
        where (split_part(s.slot->>'value', ':', 2))::integer % 15 <> 0
    ) then
        raise exception 'Pickup slots must align to quarter-hours';
    end if;
end;
$$;

rollback;

select 'Store hours regression checks passed; test edits rolled back.' as result;
