import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { setImmediate } from 'node:timers/promises';
import { dailyLimit } from '../src/lib/dailyLimit.js';

const file = name => readFileSync(new URL('../../extension/' + name, import.meta.url), 'utf8');
const today = '2026-12-20T23:10:00Z'; // 00:10 in Zagreb
const row = { assignment_id: 'a', completed: false, watched_seconds: 12, updated_at: today };
const first = { ...row, completed: true, completed_at: today, watched_seconds: 43 };
const second = { ...first, assignment_id: 'b', watched_seconds: 360 };
const profile = { daily_video_limit: 2, daily_time_limit_sec: 1500 };
const short = { videos_watched: 1, seconds_watched: 10 };
const day = '2026-12-21';

function worker(rows, token = 'session', usage = []) {
    const data = { config: { accessToken: token, supabaseUrl: 'https://example.test' } };
    const limits = { ...profile };
    const requests = [];
    let listener;
    const event = { addListener() {} };
    const chrome = {
        runtime: { onInstalled: event, onMessageExternal: event, onMessage: {
            addListener(fn) { listener = fn; }
        } },
        alarms: { onAlarm: event },
        storage: { local: {
            async get() { return structuredClone(data); },
            async set(values) { Object.assign(data, structuredClone(values)); }
        } }
    };
    runInNewContext(file('background.js'), {
        chrome, AbortSignal,
        Date: class extends Date {
            constructor(value = today) { super(value); }
            static now() { return Date.parse(today); }
        },
        async fetch(url, options) {
            const path = new URL(url);
            const body = options.body && JSON.parse(options.body);
            requests.push({ path, body });
            if (token === 'expired') return { ok: false, status: 401 };
            if (options.method === 'PATCH') Object.assign(limits, body);
            const result = {
                '/auth/v1/user': { id: 'me' },
                '/rest/v1/profiles': [limits],
                '/rest/v1/daily_usage': usage,
                '/rest/v1/video_watch_progress': rows,
                '/rest/v1/rpc/increment_usage': null
            };
            assert.ok(path.pathname in result);
            return { ok: true, json: () => result[path.pathname] };
        }
    });
    function send(message) {
        return new Promise(resolve => listener(message, {}, resolve));
    }
    return { send, requests, limits };
}

async function popup(send) {
    const elements = Object.fromEntries([...file('popup.html').matchAll(/id="([^"]+)"/g)]
        .map(([, id]) => [id, { addEventListener() {} }]));
    let refresh;
    runInNewContext(file('popup.js'), {
        document: { getElementById: id => elements[id] },
        chrome: { runtime: { sendMessage: send } },
        setInterval(fn) { refresh = fn; }
    });
    await setImmediate();
    return { elements, refresh };
}

test('two group starts consume two slots, allow resuming the second and block the third', () => {
    const rows = [first, { ...row, assignment_id: 'b', watched_seconds: 0 }];
    assert.equal(dailyLimit(profile, [], [first], day, 'b').blocked, false);
    assert.equal(dailyLimit(profile, [], rows, day, 'b').blocked, false);
    assert.equal(dailyLimit(profile, [], rows, day, 'b', second).blocked, true);
    assert.equal(dailyLimit(profile, [], [first, second], day, 'c').blocked, true);
    assert.equal(dailyLimit(profile, [], rows, '2026-12-22', 'c').videos, 0);
});

test('one Short and one group video reach the same count and time budgets', () => {
    assert.equal(dailyLimit(profile, [short], [first], day, 'c').blocked, true);
    const limited = { ...profile, daily_time_limit_sec: 22 };
    const result = dailyLimit(limited, [short], [row], day, 'a');
    assert.equal(result.blocked, true);
    assert.equal(result.maxSeconds, 12);
});

test('popup counts a started assignment once across checkpoints and filters yesterday', async () => {
    const rows = [row, { ...row, assignment_id: 'old', updated_at: '2026-12-20T22:59:59Z' }];
    const { send, requests } = worker(rows, 'session', [short]);
    const { elements, refresh } = await popup(send);
    assert.equal(elements.total.textContent, '2 / 2');
    assert.equal(elements.clubTime.textContent, '0 min 12 s');
    assert.equal(requests.find(r => r.path.pathname.endsWith('progress')).path.searchParams.get('user_id'), 'eq.me');
    rows.push(first);
    elements.videoLimit.value = '7';
    await refresh();
    await refresh();
    assert.equal(elements.club.textContent, 1);
    assert.equal(elements.clubTime.textContent, '0 min 43 s');
    assert.equal(elements.total.textContent, '2 / 2');
    assert.equal(elements.videos.textContent, '1');
    assert.equal(elements.videoLimit.value, '7');
    assert.ok(requests.every(r => !r.body));
});

test('two group videos block the next Short or Reel without posting a view', async () => {
    const { send, requests } = worker([first, second]);
    for (const platform of ['youtube_shorts', 'instagram_reels']) {
        const response = await send({ type: 'RECORD_VIDEO_VIEW', platform, viewId: platform });
        assert.equal(response.blocked, true);
        assert.equal(response.stats.clubVideos, 2);
        assert.equal(response.stats.videosWatched, 0);
    }
    await send({ type: 'RECORD_BLOCK_ATTEMPT' });
    assert.deepEqual(requests.filter(r => r.body).map(r => r.body),
        [{ add_videos: 0, add_seconds: 0, add_bypass: 1 }]);
});

test('only the final allowed Short can play when concurrent tabs compete for one slot', async () => {
    const { send } = worker([first]);
    const [a, b] = await Promise.all(['a','b'].map(viewId => send({ type: 'RECORD_VIDEO_VIEW', viewId })));
    assert.equal(a.stats.lastView, 'a');
    assert.equal(b.blocked, true);
    const tick = viewId => send({ type: 'RECORD_WATCH_TICK', viewId, seconds: 5 });
    assert.equal((await tick('b')).stats.watchSeconds, 0);
    assert.equal((await tick('a')).stats.watchSeconds, 5);
});

test('saving limits updates the linked profile and stops at the remaining shared time', async () => {
    const { send, limits } = worker([{ ...row, watched_seconds: 59 }]);
    await send({ type: 'UPDATE_CONFIG', payload: { dailyVideoLimit: 5, dailyMinutesLimit: 1 } });
    assert.deepEqual(limits, { daily_video_limit: 5, daily_time_limit_sec: 60 });
    await send({ type: 'RECORD_VIDEO_VIEW', viewId: 'v' });
    const tick = await send({ type: 'RECORD_WATCH_TICK', viewId: 'v', seconds: 5 });
    assert.equal(tick.stats.watchSeconds, 1);
    assert.equal((await send({ type: 'RECORD_VIDEO_VIEW', viewId: 'next' })).blocked, true);
});

test('missing or expired login leaves local limits visible and asks for reconnection', async () => {
    for (const token of ['', 'expired']) {
        const { send, requests } = worker([], token);
        const { elements } = await popup(send);
        assert.equal(elements.club.textContent, '—');
        assert.equal(elements.total.textContent, '0 / 30');
        assert.match(elements.clubStatus.textContent, /poveži Google račun/i);
        assert.equal(requests.length, token ? 1 : 0);
    }
});
