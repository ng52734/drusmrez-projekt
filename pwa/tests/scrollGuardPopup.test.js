import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { setImmediate } from 'node:timers/promises';

const file = name => readFileSync(new URL('../../extension/' + name, import.meta.url), 'utf8');
const script = file('popup.js');
const html = file('popup.html');
const today = '2026-12-20T23:10:00Z'; // 00:10 in Zagreb
const row = { assignment_id: 'a', completed: false, watched_seconds: 12, updated_at: today };

async function popup(rows, token = 'session') {
    const elements = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)]
        .map(([, id]) => [id, { addEventListener() {} }]));
    const requests = [];
    let refresh;
    runInNewContext(script, {
        document: { getElementById: id => elements[id] },
        chrome: { runtime: { async sendMessage(message) {
            assert.equal(message.type, 'GET_STATUS');
            return {
                config: { accessToken: token, supabaseUrl: 'https://example.test', dailyVideoLimit: 3 },
                stats: { videosWatched: 2, watchSeconds: 30, postBlockAttempts: 0 }
            };
        } } },
        Date: class extends Date {
            constructor(value = today) { super(value); }
        },
        URLSearchParams, AbortSignal,
        setInterval(fn) { refresh = fn; },
        async fetch(url, options) {
            requests.push([new URL(url), options.method ?? 'GET']);
            if (token === 'expired') return { ok: false, status: 401 };
            return { ok: true, json: () => url.endsWith('/auth/v1/user') ? { id: 'me' } : rows };
        }
    });
    await setImmediate();
    return { elements, requests, refresh };
}

test('Focus Club adds time during playback and counts a completed assignment only once', async () => {
    const rows = [row, { ...row, assignment_id: 'old', completed: true, updated_at: '2026-12-20T22:59:59Z' }];
    const { elements, requests, refresh } = await popup(rows);
    assert.equal(elements.total.textContent, 2);
    assert.equal(elements.clubTime.textContent, '0 min 12 s');
    assert.equal(requests[1][0].searchParams.get('user_id'), 'eq.me');
    rows.push({ ...row, completed: true, completed_at: today, watched_seconds: 43 });
    elements.videoLimit.value = '7';
    await refresh();
    await refresh();
    assert.equal(elements.club.textContent, 1);
    assert.equal(elements.clubTime.textContent, '0 min 43 s');
    assert.equal(elements.total.textContent, 3);
    assert.equal(elements.videos.textContent, '2 / 3');
    assert.equal(elements.videoLimit.value, '7');
    assert.ok(requests.every(([url, method]) => method === 'GET' && !url.pathname.includes('increment_usage')));
});

test('missing or expired login leaves local limits visible and asks for reconnection', async () => {
    for (const token of ['', 'expired']) {
        const { elements, requests } = await popup([], token);
        assert.equal(elements.club.textContent, '—');
        assert.equal(elements.videos.textContent, '2 / 3');
        assert.match(elements.clubStatus.textContent, /poveži Google račun/i);
        assert.equal(requests.length, token ? 1 : 0);
    }
});
