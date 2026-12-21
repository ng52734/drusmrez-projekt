import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDuration, summarizeGroups, summarizeWeek, zagrebDate } from '../src/lib/homeMetrics.js';

const today = '2026-12-21';
const watched = {
    assignment_id: 'a', user_id: 'me', completed: true, watched_seconds: 43,
    completed_at: '2026-12-20T23:05:00Z',
};
const usage = (date, count, time) => ({
    usage_date: date, videos_watched: count, seconds_watched: time,
});
const groups = ['first', 'second'].map(id => ({
    id, name: id, memberList: [{ userId: 'me' }, { userId: 'friend' }],
}));
const video = { id: 'a', group_id: 'first', status: 'active', duration_sec: 43 };

test('one completed 43-second group video gives a one-day streak without ScrollGuard', () => {
    assert.deepEqual(summarizeWeek([], [watched], today), {
        videosWatched: 1, watchedTime: '43s', currentStreak: 1,
    });
});

test('the two sources add views and seconds but count a shared day once', () => {
    const records = [usage(today, 3, 60), usage('2026-12-20', 1, 17)];
    assert.deepEqual(summarizeWeek(records, [watched, watched], today), {
        videosWatched: 5, watchedTime: '2m', currentStreak: 2,
    });
});

test('partial playback adds time, but no view or streak until completion', () => {
    const partial = { ...watched, completed: false, watched_seconds: 24,
        completed_at: null, updated_at: watched.completed_at };
    assert.deepEqual(summarizeWeek([], [partial], today), {
        videosWatched: 0, watchedTime: '24s', currentStreak: 0,
    });
    assert.equal(summarizeWeek([], [partial, watched], today).watchedTime, '43s');
});

test('seven-day totals exclude old and future data while the streak can exceed seven days', () => {
    const records = Array.from({ length: 10 }, (_, i) => usage('2026-12-' + (13 + i), 1, 10));
    assert.deepEqual(summarizeWeek(records, [], today), {
        videosWatched: 7, watchedTime: '1m 10s', currentStreak: 9,
    });
    assert.equal(summarizeWeek(records.slice(0, 8), [], today).currentStreak, 8);
    assert.equal(summarizeWeek(records.slice(0, 7), [], today).currentStreak, 0);
    assert.equal(summarizeWeek([records[6]], [watched], today).currentStreak, 1);
});

test('Zagreb midnight respects winter and summer offsets', () => {
    assert.equal(zagrebDate(new Date('2026-12-20T22:59:59Z')), '2026-12-20');
    assert.equal(zagrebDate(new Date('2026-12-20T23:00:00Z')), today);
    assert.equal(zagrebDate(new Date('2026-06-30T22:00:00Z')), '2026-07-01');
    assert.equal(formatDuration(3720), '1h 2m');
});

test('the group card remains at 50% after the current viewer finishes', () => {
    const result = summarizeGroups([groups[0]], [video], [watched, watched,
        { ...watched, user_id: 'former' }, { ...watched, user_id: 'friend', completed: false },
    ], 'me');
    assert.equal(result.state, 'all-complete');
    assert.equal(result.video, null);
    assert.deepEqual(result.cards[0].today, { watchedCount: 1, totalMembers: 2, percent: 50 });
});

test('a group without a pick prevents all-complete even after watching every available video', () => {
    const result = summarizeGroups(groups, [video], [watched], 'me');
    assert.equal(result.state, 'no-video');
    assert.equal(result.video, null);
    assert.deepEqual(result.videos, []);
    assert.deepEqual(result.cards[0].today, { watchedCount: 1, totalMembers: 2, percent: 50 });
    assert.equal(result.cards[1].today, null);
});

test('all-complete requires a watched active pick in every group', () => {
    const second = { ...video, id: 'b', group_id: 'second' };
    const pending = summarizeGroups(groups, [video, second], [watched], 'me');
    assert.equal(pending.state, 'ready');
    assert.deepEqual(pending.videos.map(item => item.id), ['b']);
    const done = summarizeGroups(groups, [video, second],
        [watched, { ...watched, assignment_id: 'b' }], 'me');
    assert.equal(done.state, 'all-complete');
    assert.deepEqual(done.videos, []);
});

test('completed and pending groups have separate counts and the pick matches its card', () => {
    const b = { ...video, id: 'b', group_id: 'second' };
    const result = summarizeGroups(groups, [{ ...video, status: 'completed' }, b],
        [watched, { ...watched, user_id: 'friend' },
            { ...watched, assignment_id: 'b', user_id: 'friend' }], 'me');
    assert.equal(result.cards[0].today.percent, 100);
    assert.equal(result.cards[1].today.percent, 50);
    assert.equal(result.video.groupId, 'second');
    assert.equal(result.video.watchedCount, 1);
    assert.equal(result.video.duration, '43s');
});

test('no video, a cancelled video and a video with zero completions are distinct', () => {
    assert.equal(summarizeGroups([], [], [], 'me').state, 'no-groups');
    const cancelled = summarizeGroups(groups, [{ ...video, status: 'cancelled' }], [], 'me');
    assert.equal(cancelled.state, 'no-video');
    assert.equal(cancelled.cards[0].today, null);
    assert.equal(summarizeGroups(groups, [video], [], 'me').cards[0].today.percent, 0);
});
