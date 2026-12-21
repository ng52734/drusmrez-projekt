(() => {
    const OVERLAY_ID = "sg-blocker-overlay";
    let currentUrl = location.href;
    let viewId;
    let lastCountedKey = "";
    let config = null;
    let stats = null;
    let tickTimer = null;
    let overlayTimer = null;

    function detectPlatform(url = location.href) {
        if (/youtube\.com\/shorts\//i.test(url)) return "youtube_shorts";
        if (/instagram\.com\/(reels|reel)\//i.test(url)) return "instagram_reels";
        return null;
    }

    function extractShortId(url = location.href) {
        const ytMatch = url.match(/\/shorts\/([^/?#]+)/i);
        if (ytMatch) return `yt:${ytMatch[1]}`;
        const igMatch = url.match(/\/(reels|reel)\/([^/?#]+)/i);
        if (igMatch) return `ig:${igMatch[2]}`;
        return url;
    }

    function pauseAllVideos() {
        document.querySelectorAll("video").forEach((v) => {
            try {
                v.pause();
            } catch { }
        });
    }

    function removeOverlay() {
        const existing = document.getElementById(OVERLAY_ID);
        if (existing) existing.remove();
        if (overlayTimer) {
            clearInterval(overlayTimer);
            overlayTimer = null;
        }
    }

    function renderOverlay(mode, remainingSeconds = 0) {
        pauseAllVideos();

        let el = document.getElementById(OVERLAY_ID);
        if (!el) {
            el = document.createElement("div");
            el.id = OVERLAY_ID;
            document.documentElement.appendChild(el);
        }

        const watchedMin = ((stats.watchSeconds + (stats.clubSeconds || 0)) / 60).toFixed(1);
        const title =
            mode === "daily_limit"
                ? "Dnevni limit je dosegnut"
                : "Kratka pauza (anti-doomscroll)";

        const subtitle =
            mode === "daily_limit"
                ? `Ukupno: ${stats.videosWatched + (stats.clubVideos || 0)}/${config.dailyVideoLimit} videa · ${watchedMin}/${config.dailyMinutesLimit} min.`
                : `Prebrzo mijenjanje videa ili ciklički cooldown. Nastavak za ${remainingSeconds}s.`;

        const dashboardUrl = config.pwaUrl || "#";
        const dashboardHref = dashboardUrl === "#"
            ? dashboardUrl
            : `${dashboardUrl}${dashboardUrl.includes("?") ? "&" : "?"}extension_id=${encodeURIComponent(chrome.runtime.id)}`;

        el.innerHTML = `
      <div class="sg-card" role="dialog" aria-modal="true">
        <div class="sg-badge">ScrollGuard</div>
        <h2>${title}</h2>
        <p>${subtitle}</p>
        <div class="sg-actions">
          <a class="sg-btn sg-primary" href="${dashboardHref}" target="_blank" rel="noopener noreferrer">
            Otvori dashboard (PWA)
          </a>
          <button class="sg-btn sg-secondary" id="sg-attempt-btn" type="button">
            Pokušaj nastaviti
          </button>
        </div>
      </div>
    `;

        const btn = document.getElementById("sg-attempt-btn");
        if (btn) {
            btn.onclick = () => {
                chrome.runtime.sendMessage({
                    type: "RECORD_BLOCK_ATTEMPT",
                    platform: detectPlatform()
                });
            };
        }
    }

    function evaluateLockState() {
        if (!detectPlatform()) return removeOverlay();
        if (!config || !stats) return;
        const now = Date.now();
        const limitSeconds = config.dailyMinutesLimit * 60;

        const videos = stats.videosWatched + (stats.clubVideos || 0);
        const currentAllowed = viewId && stats.lastView === viewId && videos === config.dailyVideoLimit;
        if ((!currentAllowed && videos >= config.dailyVideoLimit) ||
            stats.watchSeconds + (stats.clubSeconds || 0) >= limitSeconds) {
            clearInterval(overlayTimer);
            overlayTimer = null;
            renderOverlay("daily_limit", 0);
            return;
        }

        if (stats.cooldownUntil && stats.cooldownUntil > now) {
            const rem = Math.ceil((stats.cooldownUntil - now) / 1000);
            renderOverlay("cooldown", rem);
            if (!overlayTimer) {
                overlayTimer = setInterval(() => {
                    const left = Math.ceil((stats.cooldownUntil - Date.now()) / 1000);
                    if (left <= 0) {
                        removeOverlay();
                    } else {
                        renderOverlay("cooldown", left);
                    }
                }, 500);
            }
            return;
        }

        removeOverlay();
    }

    async function refreshStatus() {
        const res = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
        if (!res?.stats) return;
        config = res.config;
        stats = res.stats;
        evaluateLockState();
    }

    async function onRouteChange() {
        const platform = detectPlatform();
        if (!platform) {
            viewId = null;
            lastCountedKey = "";
            removeOverlay();
            return;
        }

        const key = extractShortId();
        if (key === lastCountedKey) {
            evaluateLockState();
            return;
        }
        lastCountedKey = key;
        const requestId = crypto.randomUUID();
        viewId = requestId;
        evaluateLockState();

        const res = await chrome.runtime.sendMessage({
            type: "RECORD_VIDEO_VIEW",
            platform,
            viewId, videoId: key
        });

        if (res?.stats && viewId === requestId) {
            config = res.config;
            stats = res.stats;
            evaluateLockState();
        }
    }

    function startWatchTimer() {
        if (tickTimer) clearInterval(tickTimer);
        tickTimer = setInterval(async () => {
            const platform = detectPlatform();
            if (!platform || document.hidden) return;
            if (document.getElementById(OVERLAY_ID)) {
                pauseAllVideos();
                return;
            }

            if (![...document.querySelectorAll("video")].some(v => !v.paused && !v.ended)) return;
            const res = await chrome.runtime.sendMessage({
                type: "RECORD_WATCH_TICK", viewId,
                seconds: 5
            });
            if (res && res.stats) {
                stats = res.stats;
                evaluateLockState();
            }
        }, 5000);
    }

    // SPA navigacija (YouTube/Instagram koriste pushState/popstate)
    const origPushState = history.pushState;
    history.pushState = function (...args) {
        const ret = origPushState.apply(this, args);
        window.dispatchEvent(new Event("sg:urlchange"));
        return ret;
    };

    window.addEventListener("popstate", () => window.dispatchEvent(new Event("sg:urlchange")));
    window.addEventListener("sg:urlchange", () => {
        if (location.href !== currentUrl) {
            currentUrl = location.href;
            onRouteChange();
        }
    });

    // Fallback za slučajeve kad se URL promijeni bez hookanog pushState-a
    setInterval(() => {
        if (location.href !== currentUrl) {
            currentUrl = location.href;
            onRouteChange();
        }
    }, 800);

    // Sinkronizacija ako se config/stats promijene iz popupa ili drugog taba
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (changes.config) config = changes.config.newValue;
        if (changes.stats) stats = changes.stats.newValue;
        evaluateLockState();
    });

    (async () => {
        if (detectPlatform()) await onRouteChange();
        startWatchTimer();
        setInterval(() => {
            if (detectPlatform() && !document.hidden) refreshStatus();
        }, 15000);
    })();
})();