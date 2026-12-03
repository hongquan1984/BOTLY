-- Purge the owner's detective progress while retaining the Supabase Auth account.
create or replace function public.healthclues_purge_due_data_deletions_v1(p_run_at timestamptz,p_limit integer default 10)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_request record; v_user uuid; v_limit integer; v_processed integer:=0;
begin
  if p_run_at is null then raise exception 'invalid_run_time' using errcode='22023'; end if;
  v_limit:=greatest(1,least(coalesce(p_limit,10),100));
  for v_request in
    select id,user_id from public.healthclues_account_deletion_requests
    where status='requested' and user_id is not null and purge_after<=p_run_at
    order by requested_at for update skip locked limit v_limit
  loop
    v_user:=v_request.user_id;
    -- Wait for an in-flight solve before removing its progress and rewards.
    perform pg_advisory_xact_lock(hashtextextended('healthclues-detective:' || v_user::text, 0));
    delete from public.healthclues_community_reports r where r.reporter_user_id=v_user or r.public_journey_id in (select p.id from public.healthclues_public_journeys p where p.user_id=v_user);
    delete from public.healthclues_journey_follows f where f.follower_user_id=v_user or f.public_journey_id in (select p.id from public.healthclues_public_journeys p where p.user_id=v_user);
    delete from public.healthclues_public_journeys where user_id=v_user;
    delete from public.healthclues_notification_deliveries where user_id=v_user;
    delete from public.healthclues_email_preferences where user_id=v_user;
    delete from public.healthclues_toolkit_entry_events where user_id=v_user;
    delete from public.healthclues_toolkit_entry_requests where user_id=v_user;
    delete from public.healthclues_journal_entries where user_id=v_user;
    delete from public.healthclues_usage_occurrences where user_id=v_user;
    delete from public.healthclues_daily_usage_records where user_id=v_user;
    delete from public.healthclues_daily_checkins where user_id=v_user;
    delete from public.healthclues_toolkit_entries where user_id=v_user;
    delete from public.healthclues_toolkit_collection where user_id=v_user;
    delete from public.healthclues_catalog_proposals where user_id=v_user;
    delete from public.healthclues_personal_tools where user_id=v_user;
    delete from public.healthclues_knowledge_attempts where user_id=v_user;
    delete from public.healthclues_knowledge_discoveries where user_id=v_user;
    delete from public.healthclues_boss_attempts where user_id=v_user;
    delete from public.healthclues_boss_clears where user_id=v_user;
    delete from public.healthclues_world_unlocks where user_id=v_user;
    delete from public.healthclues_knowledge_currency_ledger where user_id=v_user;
    delete from public.healthclues_user_milestones where user_id=v_user;
    delete from public.healthclues_user_rewards where user_id=v_user;
    delete from public.healthclues_detective_player_progress where user_id=v_user;
    delete from public.healthclues_xp_ledger where user_id=v_user;
    delete from public.healthclues_discovery_activity where user_id=v_user;
    delete from public.healthclues_wellness_worlds where user_id=v_user;
    delete from public.healthclues_profiles where user_id=v_user;
    -- Marking the request purged also deletes the wallet via the existing trigger.
    update public.healthclues_account_deletion_requests set user_id=null,status='purged',purged_at=p_run_at
      where id=v_request.id;
    v_processed:=v_processed+1;
  end loop;
  return v_processed;
end;
$$;

revoke all on function public.healthclues_purge_due_data_deletions_v1(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.healthclues_purge_due_data_deletions_v1(timestamptz, integer)
  to service_role;
