import { useMemo } from 'react';
import { supabase } from './supabase.js';
import { useVisibleQuery } from './useHomeMetrics.js';

export function useDailyTasks(userId, today) {
    const load = useMemo(() => {
        if (!userId) return null;
        return async () => {
            const { data, error } = await supabase.rpc('get_my_daily_video_tasks');
            if (error) throw error;
            if (data?.date !== today || !Array.isArray(data.tasks) || !Number.isFinite(data.points)) {
                throw new Error('Invalid daily task response for ' + today);
            }
            return data;
        };
    }, [userId, today]);
    return useVisibleQuery(load);
}
