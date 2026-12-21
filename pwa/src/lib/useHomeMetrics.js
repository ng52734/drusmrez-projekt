import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { summarizeGroups, summarizeWeek } from './homeMetrics.js';

// Keep the previous display during background refreshes, but never reuse a
// snapshot from another account, date or group list.
export function useVisibleQuery(query) {
    const [snapshot, setSnapshot] = useState(null);
    useEffect(() => {
        if (!query) return;
        let disposed = false;
        let busy = false;
        async function refresh() {
            if (document.hidden || busy) return;
            busy = true;
            try {
                const data = await query();
                if (!disposed) setSnapshot({ query, data });
            } catch (error) {
                if (!disposed) {
                    console.error('Could not refresh activity:', error);
                    setSnapshot({ query, data: null });
                }
            } finally {
                busy = false;
            }
        }
        refresh();
        const timer = setInterval(refresh, 15000);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            disposed = true;
            clearInterval(timer);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [query]);
    return snapshot?.query === query ? snapshot?.data : undefined;
}

// Streaks can be longer than a week. Page through the user's own history
// instead of silently dropping older days at the API's result limit.
async function history(table, columns, userId) {
    const rows = [];
    const size = 500;
    for (let start = 0; ; start += size) {
        const { data, error } = await supabase.from(table)
            .select(columns)
            .eq('user_id', userId)
            .order('id')
            .range(start, start + size - 1);
        if (error) throw error;
        rows.push(...data);
        if (data.length < size) return rows;
    }
}

export function useWeeklyStats(userId, today) {
    const load = useCallback(async () => {
        const [usage, progress] = await Promise.all([
            history('daily_usage', 'usage_date, videos_watched, seconds_watched', userId),
            history('video_watch_progress',
                'assignment_id, watched_seconds, completed, completed_at, updated_at', userId),
        ]);
        return summarizeWeek(usage, progress, today);
    }, [userId, today]);
    return useVisibleQuery(userId ? load : null);
}

export function useGroupVideos(groups, userId, today) {
    const load = useCallback(async () => {
        if (!groups.length) return summarizeGroups([], [], [], userId);
        const { data: assignments, error } = await supabase
            .from('daily_video_assignments')
            .select('id, group_id, status, title, thumbnail_url, duration_sec')
            .in('group_id', groups.map(group => group.id))
            .neq('status', 'cancelled')
            .eq('assigned_date', today);
        if (error) throw error;
        if (!assignments.length) return summarizeGroups(groups, [], [], userId);

        const { data: progress, error: progressError } = await supabase
            .from('video_watch_progress')
            .select('assignment_id, user_id, completed')
            .in('assignment_id', assignments.map(item => item.id))
            .eq('completed', true);
        if (progressError) throw progressError;
        return summarizeGroups(groups, assignments, progress, userId);
    }, [groups, userId, today]);

    const result = useVisibleQuery(userId ? load : null);
    return result ?? {
        cards: groups.map(group => ({ ...group, progressError: result === null })),
        videos: [],
        video: null,
        state: result === null ? 'error' : 'loading',
    };
}
