const zagreb = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zagreb', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function zagrebDate(date = new Date()) {
    return zagreb.format(date);
}

export function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    const rest = seconds % 60;
    if (hours) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
    if (minutes) return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
    return `${rest}s`;
}

// Subtract calendar days from a date label, including across DST changes.
function daysBefore(date, count) {
    const day = new Date(date + 'T00:00:00Z');
    day.setUTCDate(day.getUTCDate() - count);
    return day.toISOString().slice(0, 10);
}

export function summarizeWeek(usage, progress, today) {
    const first = daysBefore(today, 6);
    const active = new Set();
    let videosWatched = 0;
    let seconds = 0;

    function add(date, videos, time) {
        if (!date || date > today) return;
        if (videos > 0) active.add(date);
        if (date >= first) {
            videosWatched += videos;
            seconds += time;
        }
    }

    for (const day of usage) {
        add(day.usage_date, day.videos_watched, day.seconds_watched);
    }

    // Progress is cumulative per assignment. A replay is not another viewing.
    const byAssignment = new Map();
    for (const row of progress) {
        const previous = byAssignment.get(row.assignment_id);
        if (!previous || (row.completed && !previous.completed) ||
            (row.completed === previous.completed && row.watched_seconds > previous.watched_seconds)) {
            byAssignment.set(row.assignment_id, row);
        }
    }
    for (const row of byAssignment.values()) {
        const timestamp = row.completed_at || row.updated_at;
        add(zagrebDate(new Date(timestamp)), row.completed ? 1 : 0, row.watched_seconds);
    }

    // Keep yesterday's streak until the current day has ended.
    let currentStreak = 0;
    let date = active.has(today) ? today : daysBefore(today, 1);
    while (active.has(date)) {
        currentStreak++;
        date = daysBefore(date, 1);
    }
    return { watchedTime: formatDuration(seconds), videosWatched, currentStreak };
}

// Use the same assignment and member counts for the group cards and today's pick.


export function summarizeGroups(groups, assignments, progress, userId) {
    const finished = new Map();

    for (const row of progress) {
        if (!row.completed) continue;

        if (!finished.has(row.assignment_id)) {
            finished.set(row.assignment_id, new Set());
        }

        finished.get(row.assignment_id).add(row.user_id);
    }

    const videos = [];

    const cards = groups.map(group => {
        const assignment = assignments.find(item =>
            item.group_id === group.id && item.status !== 'cancelled'
        );

        if (!assignment) {
            return { ...group, today: null };
        }

        const viewers = finished.get(assignment.id);
        const members = new Set(group.memberList.map(member => member.userId));
        const totalMembers = members.size;
        const watchedCount = [...members].filter(id => viewers?.has(id)).length;
        const percent = totalMembers
            ? Math.round(100 * watchedCount / totalMembers)
            : 0;

        // Only include active videos that this user hasn't completed.
        if (assignment.status === 'active' && !viewers?.has(userId)) {
            videos.push({
                id: assignment.id,
                groupId: group.id,
                groupName: group.name,
                title: assignment.title,
                description: `Today's video from ${group.name}.`,
                duration: assignment.duration_sec
                    ? formatDuration(assignment.duration_sec)
                    : 'Duration unavailable',
                category: group.name,
                watchedCount,
                totalMembers,
                thumbnailUrl: assignment.thumbnail_url,
            });
        }

        return {
            ...group,
            today: { watchedCount, totalMembers, percent }
        };
    });

    const activeGroupIds = new Set(
        assignments
            .filter(item => item.status === 'active')
            .map(item => item.group_id)
    );

    const allGroupsHaveActiveVideos = groups.every(
        group => activeGroupIds.has(group.id)
    );

    const state = videos.length
        ? 'ready'
        : !groups.length
            ? 'no-groups'
            : allGroupsHaveActiveVideos
                ? 'all-complete'
                : 'no-video';

    return {
        cards,
        videos,
        video: videos[0] || null,
        state
    };
}


