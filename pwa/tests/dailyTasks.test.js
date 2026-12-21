import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());

const { default: TasksPage } = await vite.ssrLoadModule('/src/pages/TasksPage.jsx');
const { default: HomePage } = await vite.ssrLoadModule('/src/pages/HomePage.jsx');
const { default: RewardBalance } = await vite.ssrLoadModule('/src/components/RewardBalance.jsx');
const tasks = [
    { id: 'a', title: 'Watch', description: 'Finish a video.', rewardPoints: 20, completed: true },
    { id: 'b', title: 'Vote', description: 'Vote either way.', rewardPoints: 10, completed: false },
];
const render = (component, props) => renderToStaticMarkup(createElement(component, props));

test('Home and Daily Tasks display the same read-only completion and reward', () => {
    const home = render(HomePage, { tasks, groups: [], videoState: 'no-video' });
    const page = render(TasksPage, { tasks });
    for (const html of [home, page]) {
        assert.equal(html.match(/fc-task-check done/g)?.length, 1);
        assert.doesNotMatch(html, /<button[^>]*fc-task-check|type="checkbox"/);
        assert.match(html, /\+20 pts/);
        assert.match(html, /\+10 pts/);
    }
    assert.match(page, /1 of 2 completed/);
    assert.match(page, /Vote either way/);
    assert.match(page, /width:50%/);
    assert.doesNotMatch(page, /Great work/);
});

test('only a fully completed list shows the success message', () => {
    const done = tasks.map(task => ({ ...task, completed: true }));
    assert.match(render(TasksPage, { tasks: done }), /Great work/);
    assert.doesNotMatch(render(TasksPage, { tasks: [] }), /Great work/);
});

test('daily tasks distinguish loading from query failure', () => {
    assert.match(render(TasksPage, {}), /Loading daily tasks/);
    assert.match(render(TasksPage, { tasks: null }), /role="alert"/);
});

test('loading and query failures are distinct from a confirmed zero balance', () => {
    assert.match(render(RewardBalance, { points: null, loading: true }), /Loading points/);
    const failure = render(RewardBalance, { points: null, error: 'Network error' });
    assert.match(failure, /Points unavailable/);
    assert.doesNotMatch(failure, />0 points</);
    assert.match(render(RewardBalance, { points: 0 }), />0 points</);
    assert.match(render(RewardBalance, { points: 77 }), />77 points</);
    assert.match(render(RewardBalance, { points: 77, error: 'Refresh failed' }), />77 points</);
});

test('Home distinguishes waiting for all picks from waiting for the remaining groups', () => {
    const waiting = { id: 'second', today: null };
    const watched = { id: 'first', today: { watchedCount: 1, totalMembers: 2, percent: 50 } };
    const home = groups => render(HomePage, { tasks, groups, videoState: 'no-video' });
    assert.match(home([waiting]), /Your group curators/);
    const mixed = home([watched, waiting]);
    assert.match(mixed, /watched all available videos/);
    assert.match(mixed, /1 of 2 members finished/);
    assert.doesNotMatch(mixed, /all caught up/);
});
