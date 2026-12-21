import { zagrebDate } from './homeMetrics.js';

// An assignment consumes one slot on first playback. Its checkpoints and
// subsequent resumes replace the same progress, never a second daily_usage row.
export function dailyLimit(profile, usage, rows, today, assignmentId, latest) {
    const assignments = new Map();
    for (const row of latest ? [...rows, latest] : rows) {
        if (zagrebDate(new Date(row.completed_at || row.updated_at)) !== today) continue;
        const prior = assignments.get(row.assignment_id);
        if (!prior || row.watched_seconds > prior.watched_seconds || (row.completed && !prior.completed)) {
            assignments.set(row.assignment_id, row);
        }
    }
    const current = assignments.get(assignmentId);
    const videos = usage.reduce((n, row) => n + row.videos_watched, assignments.size);
    let seconds = usage.reduce((n, row) => n + row.seconds_watched, 0);
    for (const row of assignments.values()) seconds += row.watched_seconds;
    const maxSeconds = profile.daily_time_limit_sec - seconds + (current?.watched_seconds ?? 0);
    const blocked = seconds >= profile.daily_time_limit_sec ||
        videos > profile.daily_video_limit ||
        (videos === profile.daily_video_limit && (!current || current.completed));
    return { videos, seconds, maxSeconds, blocked };
}
