// Notify the app even if it wasn't open at sign-out. No credentials cross the DOM.
(() => {
    function notify() {
        window.dispatchEvent(new CustomEvent("scrollguard:ready", { detail: chrome.runtime.id }));
    }
    window.addEventListener("focusclub:ready", notify);
    window.addEventListener("online", notify);
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes.pendingLogout?.newValue) notify();
    });
})();
