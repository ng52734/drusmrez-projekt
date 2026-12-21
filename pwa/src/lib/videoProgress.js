export function createVideoProgress() {
    let through = 0;
    let previous = null;
    let knownDuration = 0;

    return function sample({ position, duration: reported, now, rate = 1, playing, ended, saved = 0 }) {
        // The iframe can briefly lose metadata when it returns to the start.
        if (Number.isFinite(reported) && reported > 0) knownDuration = reported;
        const duration = knownDuration;
        through = Math.max(through, saved);
        if (!Number.isFinite(position) || position < 0) {
            previous = null;
            return null;
        }

        let reachedEnd = false;
        if (previous && previous.position <= through + 1) {
            const delta = position - previous.position;
            const elapsed = (now - previous.now) / 1000;
            const expected = elapsed * Math.max(rate, previous.rate);
            // Allow for player timing jitter and whole-second saved positions.
            if (delta >= 0 && delta <= expected + 0.4) {
                through = Math.max(through, position);
                reachedEnd = delta > 0 && position >= duration - 0.05;
            } else if (delta < 0 && position <= 1 && elapsed <= 1.5 &&
                previous.position <= through && duration - through <= 1 &&
                duration - previous.position + position <= expected + 0.1) {
                // A 500 ms poll can straddle the end and the start of an automatic replay.
                reachedEnd = true;
            }
        }
        previous = playing ? { position, rate, now } : null;

        // YouTube can return zero until the video's metadata is ready.
        if (!duration) return null;
        const total = Math.max(1, Math.round(duration));
        const finished = reachedEnd || (ended && through > 0 && through >= duration - 0.75);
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
