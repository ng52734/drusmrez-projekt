import assert from 'node:assert/strict';
import test from 'node:test';
import { createProgressWriter, createVideoProgress, mergeProgress } from '../src/lib/videoProgress.js';

function player() {
    const track = createVideoProgress();
    return (position, time, options = {}) => track({
        position, duration: 22, playing: true, ended: false, now: time * 1000, ...options,
    });
}

const ended = { playing: false, ended: true };

test('YouTube ENDED at 26/28 completes even when the last timestamp is stale or resets', () => {
    for (const position of [26, 0, NaN]) {
        const track = createVideoProgress(28);
        for (let t = 0; t <= 26; t += 0.5) {
            assert.equal(track({ position: t, now: t * 1000, duration: 28, playing: true }).finished, false);
        }
        assert.deepEqual(track({ position, now: 26500, duration: 28, ...ended }),
            { seconds: 28, total: 28, finished: true });
    }
});

test('a pause, seek or saved timestamp alone cannot finish 26/28', () => {
    const track = createVideoProgress(28);
    const sample = (position, now, options = {}) =>
        track({ position, now, duration: 28, playing: true, ...options });
    sample(0, 0);
    assert.equal(sample(26, 26000, { playing: false }).finished, false);
    sample(26, 30000);
    assert.equal(sample(28, 30100, ended).finished, false);
    assert.equal(sample(0, 30200, ended).finished, false);
    assert.equal(createVideoProgress(28)({ position: 0, now: 0, duration: 28, ...ended, saved: 26 }).finished, false);
});

test('a brief duration drop cannot stop a 28s video at 26s', () => {
    const track = createVideoProgress(28);
    track({ position: 0, now: 0, duration: 28, playing: true });
    assert.deepEqual(track({ position: 26, now: 26000, duration: 26, playing: true }),
        { seconds: 26, total: 28, finished: false });
    assert.equal(track({ position: 28, now: 28000, duration: 28, ...ended }).finished, true);
});

test('a 26s player with 28s assigned can save from start to actual ENDED', () => {
    const track = createVideoProgress(28);
    assert.equal(track({ position: 0, now: 0, duration: 26, playing: true }).total, 28);
    assert.deepEqual(track({ position: 26, now: 26000, duration: 26, ...ended }),
        { seconds: 28, total: 28, finished: true });
});

test('continuous playback reaching the last frame finishes even without ENDED', () => {
    const sample = player();
    for (let t = 0; t < 22; t += 0.5) {
        const checkpoint = sample(t, t);
        assert.equal(checkpoint.finished, false);
        assert.equal(checkpoint.seconds, Math.min(21, Math.floor(t)));
    }
    assert.deepEqual(sample(22, 22), { seconds: 22, total: 22, finished: true });
});

test('a loop across the last sample finishes even if duration temporarily disappears', () => {
    const sample = player();
    sample(0, 0);
    sample(21.3, 21.3, { rate: 2 });
    assert.deepEqual(sample(0.3, 21.8, { duration: 0 }),
        { seconds: 22, total: 22, finished: true });
});

test('a final pause at the actual duration completes, but rounded display time alone does not', () => {
    const sample = player();
    sample(0, 0);
    assert.equal(sample(22, 22, { duration: 22.7 }).finished, false);
    assert.equal(sample(22.68, 22.68, { duration: 22.7, playing: false }).finished, true);
});

test('seeking to the last frame and looping cannot finish an unwatched section', () => {
    const sample = player();
    sample(0, 0);
    sample(4, 4);
    assert.equal(sample(22, 4.1).finished, false);
    assert.equal(sample(0, 4.2).finished, false);
    assert.equal(sample(0, 5, ended).finished, false);
});

test('a seek to the end or across a pause cannot finish the video', () => {
    const sample = player();
    sample(0, 0);
    sample(5, 5);
    assert.equal(sample(22, 5.1, ended).finished, false);
    sample(5, 10);
    sample(5, 11, { playing: false });
    sample(17, 40);
    assert.equal(sample(22, 45, ended).seconds, 5);
    sample(5, 46);
    assert.equal(sample(22, 63, ended).finished, true);
});

test('buffering, delayed metadata and rate changes preserve contiguous progress', () => {
    const sample = player();
    assert.equal(sample(0, 0, { duration: 0 }), null);
    assert.equal(sample(2, 2).seconds, 2);
    sample(3, 3, { playing: false });
    sample(3, 30, { rate: 2 });
    assert.equal(sample(21.5, 39.25, { rate: 2 }).seconds, 21);
    assert.equal(sample(0, 39.5, ended).finished, true);
});

test('saved progress survives replay and can be resumed', () => {
    const sample = player();
    sample(0, 0, { saved: 10 });
    assert.equal(sample(5, 5).seconds, 10);
    sample(10, 5.1);
    assert.equal(sample(22, 17.1, ended).finished, true);
});

test('slow requests are serialized and the final save takes priority', async () => {
    const writes = [];
    const writer = createProgressWriter(async checkpoint => {
        writes.push(checkpoint.seconds);
        return { completed: checkpoint.finished };
    }, () => {}, assert.fail);
    const first = writer.save({ seconds: 0 });
    writer.save({ seconds: 5 });
    writer.save({ seconds: 22, finished: true });
    writer.save({ seconds: 20 });
    assert.deepEqual(writes, [0]);
    await first;
    await writer.save({ seconds: 10 });
    assert.deepEqual(writes, [0, 22]);
});

test('failed start and end checkpoints can be retried without false confirmation', async () => {
    const writes = [];
    const saved = [];
    const errors = [];
    const writer = createProgressWriter(async checkpoint => {
        writes.push(checkpoint.seconds);
        if (writes.length % 2) throw new Error('offline');
        return { completed: checkpoint.finished };
    }, row => saved.push(row.completed), err => errors.push(err.message));
    await writer.save({ seconds: 0, finished: false });
    await writer.save({ seconds: 22, finished: true });
    assert.deepEqual(saved, [false]);
    await writer.retry();
    assert.deepEqual(writes, [0, 0, 22, 22]);
    assert.deepEqual(errors, ['offline', 'offline']);
    assert.deepEqual(saved, [false, true]);
});

test('an old player cannot update the new group after unmounting', async () => {
    const writer = createProgressWriter(async () => ({ completed: true }), assert.fail, assert.fail);
    const saving = writer.save({ seconds: 22, finished: true });
    writer.stop();
    await saving;
});

test('a stale group poll does not replace a confirmed completion', () => {
    const started = { assignment_id: 'a', user_id: 'me', watched_seconds: 0, completed: false };
    const other = { ...started, user_id: 'other' };
    const finished = { ...started, watched_seconds: 22, completed: true };
    assert.deepEqual(mergeProgress([started, other], finished), [other, finished]);
    assert.deepEqual(mergeProgress([other, finished], started), [other, finished]);
    assert.deepEqual(mergeProgress([other], finished), [other, finished]);
});
