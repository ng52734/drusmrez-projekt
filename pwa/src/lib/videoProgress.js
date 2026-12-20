export function createVideoProgress() {
    let through = 0;
    let previous = null;

    return function sample({ position, duration, now, rate = 1, playing, ended, saved = 0 }) {
        through = Math.max(through, saved);
        if (!Number.isFinite(position) || position < 0) {
            previous = null;
            return null;
        }

        if (previous) {
            const delta = position - previous.position;
            const elapsed = (now - previous.now) / 1000;
            // Allow for player timing jitter and whole-second saved positions.
            const continuous = previous.position <= through + 1 &&
                delta >= 0 && delta <= elapsed * Math.max(rate, previous.rate) + 0.4;
            if (continuous) through = Math.max(through, position);
        }
        previous = playing ? { position, rate, now } : null;

        // YouTube can return zero until the video's metadata is ready.
        if (!Number.isFinite(duration) || duration <= 0) return null;
        const total = Math.max(1, Math.round(duration));
        const finished = ended && through > 0 && through >= duration - 0.75;
        return {
            total,
            seconds: finished ? total : Math.min(Math.floor(through), total - 1),
            finished,
        };
    };
}

export function createProgressWriter(write, onSaved, onError) {
    let start = null;
    let pending = null;
    let busy = false;
    let stopped = false;

    async function flush() {
        if (busy || stopped) return;
        busy = true;
        try {
            while (!stopped && (start || pending)) {
                const checkpoint = start || pending;
                let row;
                try {
                    row = await write(checkpoint);
                } catch (error) {
                    if (stopped) return;
                    if (!start && checkpoint !== pending) continue;
                    onError(error);
                    return;
                }
                if (stopped) return;
                if (checkpoint === start) start = null;
                if (checkpoint === pending) pending = null;
                stopped = row.completed;
                onSaved(row);
            }
        } finally {
            busy = false;
        }
    }

    return {
        save(checkpoint) {
            if (stopped) return;
            if (checkpoint.seconds === 0) start = checkpoint;
            else if (!pending?.finished) pending = checkpoint;
            return flush();
        },
        retry: flush,
        stop() { stopped = true; },
    };
}

export function mergeProgress(rows, saved) {
    if (!saved) return rows;
    const sameViewer = row => row.assignment_id === saved.assignment_id &&
        row.user_id === saved.user_id;
    const existing = rows.find(sameViewer);
    if (existing?.completed || (!saved.completed && existing?.watched_seconds >= saved.watched_seconds)) {
        return rows;
    }
    return [...rows.filter(row => !sameViewer(row)), saved];
}
