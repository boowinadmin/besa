-- Atomic state change + audit event. Callable only by the service role; the
-- server authenticates the user, maps them to an actor role, and runs the
-- TypeScript state machine before calling this.

create function public.transition_escrow(
  p_escrow_id uuid,
  p_to public.escrow_status,
  p_actor_role public.escrow_actor,
  p_actor_id uuid,
  p_note text default null,
  p_auto_release_at timestamptz default null
)
returns public.escrows
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_escrow public.escrows;
  v_actors public.escrow_actor[];
  v_from public.escrow_status;
begin
  select * into v_escrow from public.escrows where id = p_escrow_id for update;
  if not found then
    raise exception 'escrow % not found', p_escrow_id using errcode = 'no_data_found';
  end if;

  v_from := v_escrow.status;

  if p_to = 'DELIVERED_LIVE_WINDOW' and p_auto_release_at is null then
    raise exception 'auto_release_at is required when entering DELIVERED_LIVE_WINDOW'
      using errcode = 'not_null_violation';
  end if;

  select t.actors into v_actors
  from public.escrow_transitions t
  where t.from_status = v_escrow.status and t.to_status = p_to;

  if v_actors is null then
    raise exception 'illegal escrow transition % -> %', v_escrow.status, p_to
      using errcode = 'check_violation';
  end if;
  if not (p_actor_role = any (v_actors)) then
    raise exception '% may not move escrow % -> %', p_actor_role, v_escrow.status, p_to
      using errcode = 'insufficient_privilege';
  end if;

  -- The named person must actually hold the role they act in.
  if (p_actor_role = 'buyer' and p_actor_id is distinct from v_escrow.buyer_id)
     or (p_actor_role = 'seller' and p_actor_id is distinct from v_escrow.seller_id)
     or (p_actor_role = 'admin' and not exists (
           select 1 from public.platform_admins a where a.user_id = p_actor_id))
  then
    raise exception 'actor % does not hold role % on escrow %', p_actor_id, p_actor_role, p_escrow_id
      using errcode = 'insufficient_privilege';
  end if;

  update public.escrows
     set status = p_to,
         delivered_at = case when p_to = 'DELIVERED_LIVE_WINDOW' then now() else delivered_at end,
         auto_release_at = case when p_to = 'DELIVERED_LIVE_WINDOW' then p_auto_release_at else auto_release_at end
   where id = p_escrow_id
  returning * into v_escrow;

  insert into public.escrow_events (escrow_id, from_status, to_status, actor_role, actor_id, note)
  values (p_escrow_id, v_from, p_to, p_actor_role, p_actor_id, p_note);

  return v_escrow;
end;
$$;

revoke execute on function public.transition_escrow(uuid, public.escrow_status, public.escrow_actor, uuid, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.transition_escrow(uuid, public.escrow_status, public.escrow_actor, uuid, text, timestamptz)
  to service_role;
