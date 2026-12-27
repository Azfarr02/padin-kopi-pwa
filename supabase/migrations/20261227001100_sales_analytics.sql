begin;

-- Restrict the revenue scan to real, verified, recorded payments.
create index payment_receipts_sales_reviewed_idx
on public.payment_receipts (reviewed_at, order_id)
include (received_amount_in_sen)
where status = 'verified'
  and is_test = false
  and reviewed_at is not null
  and received_amount_in_sen is not null;

create function public.get_sales_analytics(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
    v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
    v_start timestamptz;
    v_end timestamptz;
    v_today_start timestamptz;
    v_today_end timestamptz;
    v_result jsonb;
begin
    -- The RPC itself checks permissions; hiding an admin page is not enough.
    if auth.uid() is null or not exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role = 'admin'
    ) then
        raise exception 'ACCESS_DENIED' using errcode = '42501';
    end if;

    if p_from is null or p_to is null
       or p_from > p_to or p_to > v_today
       or p_to - p_from > 89 then
        raise exception 'INVALID_DATE_RANGE' using errcode = '22023';
    end if;

    v_start := p_from::timestamp at time zone 'Asia/Kuala_Lumpur';
    v_end := (p_to + 1)::timestamp at time zone 'Asia/Kuala_Lumpur';
    v_today_start := v_today::timestamp at time zone 'Asia/Kuala_Lumpur';
    v_today_end := (v_today + 1)::timestamp at time zone 'Asia/Kuala_Lumpur';

    -- One row per paid order: the existing verified-receipt unique index
    -- prevents double counting. Use the recorded gross received amount.
    with paid as materialized (
        select r.order_id, r.received_amount_in_sen as amount,
               (r.reviewed_at at time zone 'Asia/Kuala_Lumpur')::date as sale_day
        from public.payment_receipts r
        join public.orders o on o.id = r.order_id
        where r.status = 'verified'
          and r.is_test = false
          and o.is_test = false
          and r.reviewed_at is not null
          and r.received_amount_in_sen is not null
          and r.reviewed_at >= v_start and r.reviewed_at < v_end
    ),
    daily_totals as (
        select sale_day, sum(amount) as revenue, count(*) as orders
        from paid group by sale_day
    ),
    days as (
        select p_from + g.day_offset as sale_day
        from generate_series(0, p_to - p_from) as g(day_offset)
    ),
    product_totals as (
        select i.product_name as name, sum(i.quantity) as cups
        from public.order_items i
        join paid p on p.order_id = i.order_id
        group by i.product_name
    ),
    best as (
        select name, cups from product_totals
        order by cups desc, name asc
        limit 10
    ),
    today_total as (
        select coalesce(sum(r.received_amount_in_sen), 0) as revenue
        from public.payment_receipts r
        join public.orders o on o.id = r.order_id
        where r.status = 'verified'
          and r.is_test = false
          and o.is_test = false
          and r.reviewed_at is not null
          and r.received_amount_in_sen is not null
          and r.reviewed_at >= v_today_start and r.reviewed_at < v_today_end
    )
    select jsonb_build_object(
        'todayRevenueInSen', (select revenue from today_total),
        'revenueInSen', (select coalesce(sum(amount), 0) from paid),
        'paidOrders', (select count(*) from paid),
        'cups', (select coalesce(sum(cups), 0) from product_totals),
        'daily', (
            select coalesce(jsonb_agg(
                jsonb_build_object(
                    'date', d.sale_day,
                    'revenueInSen', coalesce(t.revenue, 0),
                    'paidOrders', coalesce(t.orders, 0)
                ) order by d.sale_day
            ), '[]'::jsonb)
            from days d left join daily_totals t using (sale_day)
        ),
        'bestSellers', (
            select coalesce(jsonb_agg(
                jsonb_build_object('name', name, 'cups', cups)
                order by cups desc, name asc
            ), '[]'::jsonb)
            from best
        )
    ) into v_result;

    return v_result;
end;
$$;

revoke execute on function public.get_sales_analytics(date, date)
from public, anon, authenticated;
grant execute on function public.get_sales_analytics(date, date)
to authenticated;

commit;
