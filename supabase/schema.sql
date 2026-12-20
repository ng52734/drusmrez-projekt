create table if not exists public.metric_events (
    id bigint generated always as identity primary key,
    user_id uuid not null default auth.uid()
        references auth.users(id)
        on delete cascade,
    event_type text not null constraint metric_events_event_type_check check (
        event_type in (
            'video_view',
            'cooldown_attempt',
            'post_block_attempt',
            'watch_tick'
        )
    ),
    platform text,
    video_hash text,
    cooldown_triggered text,
    seconds_watched integer,
    client_timestamp timestamptz not null,
    created_at timestamptz not null default now()
);

alter table public.metric_events enable row level security;

alter table public.metric_events
    add column if not exists seconds_watched integer;

alter table public.metric_events
    drop constraint if exists metric_events_event_type_check;

alter table public.metric_events
    add constraint metric_events_event_type_check check (
        event_type in (
            'video_view',
            'cooldown_attempt',
            'post_block_attempt',
            'watch_tick'
        )
    );

drop policy if exists "Users can insert their own metric events"
    on public.metric_events;
create policy "Users can insert their own metric events"
on public.metric_events
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users can read their own metric events"
    on public.metric_events;
create policy "Users can read their own metric events"
on public.metric_events
for select
to authenticated
using (user_id = auth.uid());

create index if not exists metric_events_user_id_idx
    on public.metric_events (user_id);

create index if not exists metric_events_created_at_idx
    on public.metric_events (created_at);
