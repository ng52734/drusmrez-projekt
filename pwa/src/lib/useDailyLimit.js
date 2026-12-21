import { useCallback, useState } from 'react';
import { supabase } from './supabase.js';
import { useVisibleQuery } from './useHomeMetrics.js';
import { dailyLimit } from './dailyLimit.js';
import { zagrebDate } from './homeMetrics.js';

export function useDailyLimit(userId, assignmentId, progress) {
    const today = zagrebDate();
    const load = useCallback(async () => {
        if (!assignmentId) return null;
        // Include the longest Zagreb calendar day, then filter by local date.
        const since = new Date(Date.now() - 25 * 3600000).toISOString();
        const results = await Promise.all([
            supabase.from('profiles').select('daily_video_limit,daily_time_limit_sec').eq('id', userId).single(),
            supabase.from('daily_usage').select('videos_watched,seconds_watched')
                .eq('user_id', userId).eq('usage_date', today),
            supabase.from('video_watch_progress')
                .select('assignment_id,watched_seconds,completed,completed_at,updated_at')
                .eq('user_id', userId).gte('updated_at', since),
        ]);
        for (const result of results) if (result.error) throw result.error;
        return results.map(result => result.data);
    }, [userId, today, assignmentId]);
    const snapshot = useVisibleQuery(userId && assignmentId ? load : null);
    const [checked, setChecked] = useState(null);
    const data = checked?.snapshot === snapshot && checked ? checked.data : snapshot;
    const limit = data && dailyLimit(...data, today, assignmentId, progress);

    // The player may have sat open while another device used the final slot.
    // Recheck before writing the first checkpoint. The next poll supersedes it.
    async function confirmStart() {
        const fresh = await load();
        setChecked({ snapshot, data: fresh });
        return fresh && !dailyLimit(...fresh, today, assignmentId, progress).blocked;
    }
    return { limit, confirmStart };
}
