// The extension's content script announces readiness on load and on sign-out.
// Credentials only go through Chrome messaging to an explicitly linked extension.
export function watchScrollGuard(auth, browser = window) {
    if (!browser.chrome?.runtime?.sendMessage) return;
    let disposed = false;
    const linkKey = 'focus-club-scrollguard-id';

    async function handle({ detail: id }) {
        if (typeof id !== 'string' || !/^[a-p]{32}$/.test(id)) return;
        const send = message => browser.chrome.runtime.sendMessage(id, message);
        const url = new URL(browser.location.href);
        const requested = url.searchParams.get('extension_id') === id;
        function consumeRequest() {
            if (!requested) return;
            const current = new URL(browser.location.href);
            current.searchParams.delete('extension_id');
            browser.history.replaceState(browser.history.state, '', current);
        }

        const { data: { session }, error } = await auth.getSession();
        if (disposed || error) return;
        const userId = session?.user.id;
        const status = await send({ type: 'SESSION_STATUS', userId });
        if (disposed || !status) return;
        if (status.logoutId) {
            browser.localStorage.removeItem(linkKey);
            if (status.signOut) {
                consumeRequest();
                const current = await auth.getSession();
                if (current.error) return;
                if (current.data.session?.user.id === userId) {
                    const result = await auth.signOut({ scope: 'local' });
                    if (result.error && (await auth.getSession()).data.session) return;
                }
            }
            await send({ type: 'LOGOUT_HANDLED', logoutId: status.logoutId });
            if (status.signOut) return;
        }
        if (!session || disposed) return;
        if (!requested && (!status.linked || browser.localStorage.getItem(linkKey) !== id)) return;
        const response = await send({
            type: requested ? 'CONNECT_SESSION' : 'REFRESH_SESSION',
            userId,
            accessToken: session.access_token,
        });
        if (response?.ok) {
            browser.localStorage.setItem(linkKey, id);
            consumeRequest();
        }
    }

    function onReady(event) {
        handle(event).catch(() => {
            if (!disposed) console.warn('Could not synchronize the ScrollGuard session.');
        });
    }
    browser.addEventListener('scrollguard:ready', onReady);
    browser.dispatchEvent(new Event('focusclub:ready'));
    return () => {
        disposed = true;
        browser.removeEventListener('scrollguard:ready', onReady);
    };
}
