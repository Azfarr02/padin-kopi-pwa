begin;

alter table public.payment_receipts
add column bank_reference text
    check (char_length(bank_reference) between 4 and 120),
add column received_amount_in_sen bigint
    check (received_amount_in_sen > 0);

-- Do not confirm the same real bank transaction against two orders.
create unique index payment_receipts_bank_reference_idx
on public.payment_receipts (bank_reference)
where status = 'verified' and is_test = false and bank_reference is not null;

create function public.review_order_payment(
    p_receipt_id uuid,
    p_decision text,
    p_bank_reference text,
    p_received_amount_in_sen bigint,
    p_rejection_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_admin uuid := auth.uid();
    v_order_id uuid;
    v_order record;
    v_receipt record;
    v_reference text;
begin
    if v_admin is null or not exists (
        select 1 from public.profiles
        where id = v_admin and role = 'admin'
    ) then
        raise exception 'ACCESS_DENIED';
    end if;

    select order_id into v_order_id
    from public.payment_receipts
    where id = p_receipt_id;

    if not found then
        raise exception 'RECEIPT_NOT_FOUND';
    end if;

    -- Use the same lock order as receipt submission: order, then receipt.
    select * into v_order
    from public.orders
    where id = v_order_id
    for update;

    if not found then
        raise exception 'ORDER_NOT_FOUND';
    end if;

    select * into v_receipt
    from public.payment_receipts
    where id = p_receipt_id
    for update;

    if not found
       or v_receipt.order_id <> v_order_id
       or v_order.status <> 'payment_submitted'
       or v_receipt.status <> 'submitted'
       or v_receipt.is_test is distinct from v_order.is_test
    then
        raise exception 'ORDER_STATUS_CHANGED';
    end if;

    if p_decision = 'verify' then
        if p_received_amount_in_sen is distinct from v_order.total_in_sen then
            raise exception 'AMOUNT_MISMATCH';
        end if;

        if not v_order.is_test then
            v_reference := upper(trim(p_bank_reference));

            if v_reference is null or char_length(v_reference) not between 4 and 120 then
                raise exception 'INVALID_BANK_REFERENCE';
            end if;
        else
            -- Test orders never reserve a real bank reference.
            v_reference := null;
        end if;

        update public.payment_receipts
        set status = 'verified',
            reviewed_by = v_admin,
            reviewed_at = clock_timestamp(),
            rejection_reason = null,
            bank_reference = v_reference,
            received_amount_in_sen = p_received_amount_in_sen
        where id = p_receipt_id;

        update public.orders
        set status = 'confirmed'
        where id = v_order_id;

        return jsonb_build_object('orderStatus', 'confirmed');

    elsif p_decision = 'reject' then
        if p_rejection_reason is null
           or char_length(trim(p_rejection_reason)) not between 3 and 300
        then
            raise exception 'INVALID_REJECTION_REASON';
        end if;

        update public.payment_receipts
        set status = 'rejected',
            reviewed_by = v_admin,
            reviewed_at = clock_timestamp(),
            rejection_reason = trim(p_rejection_reason)
        where id = p_receipt_id;

        update public.orders
        set status = 'payment_rejected'
        where id = v_order_id;

        return jsonb_build_object('orderStatus', 'payment_rejected');
    else
        raise exception 'INVALID_DECISION';
    end if;
end;
$$;

create function public.advance_order_status(
    p_order_id uuid,
    p_expected_status text,
    p_next_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_admin uuid := auth.uid();
    v_order record;
begin
    if v_admin is null or not exists (
        select 1 from public.profiles
        where id = v_admin and role = 'admin'
    ) then
        raise exception 'ACCESS_DENIED';
    end if;

    select * into v_order
    from public.orders
    where id = p_order_id
    for update;

    if not found then
        raise exception 'ORDER_NOT_FOUND';
    end if;

    if v_order.status is distinct from p_expected_status then
        raise exception 'ORDER_STATUS_CHANGED';
    end if;

    if p_next_status is null or not (
        (v_order.status = 'confirmed' and p_next_status = 'preparing')
        or (v_order.status = 'preparing' and p_next_status = 'ready')
        or (v_order.status = 'ready' and p_next_status = 'completed')
    ) then
        raise exception 'INVALID_STATUS_TRANSITION';
    end if;

    if not exists (
        select 1 from public.payment_receipts
        where order_id = p_order_id
          and status = 'verified'
          and is_test = v_order.is_test
    ) then
        raise exception 'PAYMENT_NOT_VERIFIED';
    end if;

    update public.orders
    set status = p_next_status
    where id = p_order_id;

    return jsonb_build_object('orderStatus', p_next_status);
end;
$$;

revoke execute on function public.review_order_payment(uuid, text, text, bigint, text)
from public, anon, authenticated;

grant execute on function public.review_order_payment(uuid, text, text, bigint, text)
to authenticated;

revoke execute on function public.advance_order_status(uuid, text, text)
from public, anon, authenticated;

grant execute on function public.advance_order_status(uuid, text, text)
to authenticated;

commit;
