export function createVideoProgress(assignedDuration = null) {
    let through = 0;
    let previous = null;
    let knownDuration = 0;
    let lastContinuous = 0;

    return function sample({ position, duration: reported, now, rate = 1, playing, ended = false, saved = 0 }) {
        // The iframe can briefly lose metadata when it returns to the start.
        if (Number.isFinite(reported) && reported > 0) {
            knownDuration = Math.max(knownDuration, reported);
        }
        // Keep the assignment's seconds for small discrepancies outside the
        // RPC's one-second rounding allowance. Never shorten playback to match.
        const playerTotal = Math.round(knownDuration);
        const normalize = assignedDuration > 0 && Math.abs(assignedDuration - playerTotal) === 2;
        const duration = normalize ? Math.max(knownDuration, assignedDuration) : knownDuration;
        through = Math.max(through, saved);
        const validPosition = Number.isFinite(position) && position >= 0;
        if (!validPosition && !ended) {
            previous = null;
            return null;
        }

        let reachedEnd = false;
        if (validPosition && previous && previous.position <= through + 1) {
            const delta = position - previous.position;
            const elapsed = (now - previous.now) / 1000;
            const expected = elapsed * Math.max(rate, previous.rate);
            // Allow for player timing jitter and whole-second saved positions.
            if (delta >= 0 && delta <= expected + 0.4) {
                through = Math.max(through, position);
                if (delta > 0) lastContinuous = position;
                reachedEnd = delta > 0 && position >= duration - 0.05;
            } else if (delta < 0 && position <= 1 && elapsed <= 1.5 &&
                previous.position <= through && duration - through <= 1 &&
                duration - previous.position + position <= expected + 0.1) {
                // A 500 ms poll can straddle the end and the start of an automatic replay.
                reachedEnd = true;
            }
        }
        // An explicit seek invalidates evidence from before the jump. At ENDED
        // the iframe can already be back at zero or have no readable position.
        if (validPosition && position > through + 0.4) lastContinuous = 0;
        previous = playing && validPosition ? { position, rate, now } : null;

        // YouTube can return zero until the video's metadata is ready.
        if (!knownDuration) return null;
        const total = normalize ? assignedDuration : Math.max(1, playerTotal);
        // Only a real end signal gets extra tolerance for a stale final timestamp.
        const tolerance = Math.min(2, knownDuration * 0.1);
        const finished = reachedEnd || (ended && lastContinuous >= knownDuration - tolerance);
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
