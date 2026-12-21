const clubDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Zagreb", year: "numeric", month: "2-digit", day: "2-digit"
});

// Group playback is already persisted by Focus Club. Never send it to increment_usage.
async function readClub(config) {
    const headers = {
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${config.accessToken}`
    };
    async function read(path) {
        const response = await fetch(config.supabaseUrl + path, {
            headers, cache: "no-store", signal: AbortSignal.timeout(5000)
        });
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
    }

    const user = await read("/auth/v1/user");
    if (!user.id) throw new Error("401");
    const now = new Date();
    // Include the longest Zagreb calendar day, then exclude yesterday locally.
    const query = new URLSearchParams({
        select: "assignment_id,completed,watched_seconds,completed_at,updated_at",
        user_id: "eq." + user.id,
        updated_at: "gte." + new Date(now.getTime() - 25 * 3600000).toISOString()
    });
    const rows = await read("/rest/v1/video_watch_progress?" + query);
    const today = clubDay.format(now);
    const assignments = new Map();
    for (const row of rows) {
        if (clubDay.format(new Date(row.completed_at || row.updated_at)) !== today) continue;
        const prior = assignments.get(row.assignment_id);
        if (!prior || (row.completed && !prior.completed) ||
            (row.completed === prior.completed && row.watched_seconds > prior.watched_seconds)) {
            assignments.set(row.assignment_id, row);
        }
    }
    let completed = 0;
    let seconds = 0;
    for (const row of assignments.values()) {
        if (row.completed) completed++;
        seconds += row.watched_seconds;
    }
    return { completed, seconds };
}

let refreshId = 0;
async function load(fillSettings = true) {
    const id = ++refreshId;
    const res = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
    if (!res || id !== refreshId) return;
    const { config, stats } = res;

    document.getElementById("videos").textContent =
        `${stats.videosWatched} / ${config.dailyVideoLimit}`;
    document.getElementById("time").textContent =
        `${(stats.watchSeconds / 60).toFixed(1)} / ${config.dailyMinutesLimit} min`;
    document.getElementById("blocked").textContent = String(stats.postBlockAttempts);

    if (fillSettings) {
        document.getElementById("videoLimit").value = config.dailyVideoLimit;
        document.getElementById("minuteLimit").value = config.dailyMinutesLimit;
        document.getElementById("supabaseUrl").value = config.supabaseUrl || "";
        document.getElementById("supabaseAnonKey").value = config.supabaseAnonKey || "";
        document.getElementById("accessToken").value = config.accessToken || "";
    }

    let club;
    let message = "Za prikaz grupnih videa odaberi „Poveži Google račun”.";
    if (config.accessToken) {
        try {
            club = await readClub(config);
            message = "";
        } catch (error) {
            message = ["401", "403"].includes(error.message)
                ? "Ponovno poveži Google račun za prikaz grupnih videa."
                : "Podaci iz Focus Cluba trenutačno nisu dostupni.";
        }
    }
    if (id !== refreshId) return;
    document.getElementById("total").textContent = club ? stats.videosWatched + club.completed : "—";
    document.getElementById("club").textContent = club?.completed ?? "—";
    document.getElementById("clubTime").textContent = club
        ? `${Math.floor(club.seconds / 60)} min ${club.seconds % 60} s` : "—";
    document.getElementById("clubStatus").textContent = message;
}

document.getElementById("saveBtn").addEventListener("click", async () => {
    const dailyVideoLimit = Math.max(1, Number(document.getElementById("videoLimit").value || 30));
    const dailyMinutesLimit = Math.max(1, Number(document.getElementById("minuteLimit").value || 25));

    await chrome.runtime.sendMessage({
        type: "UPDATE_CONFIG",
        payload: { dailyVideoLimit, dailyMinutesLimit }
    });
    document.getElementById("status").textContent = "Limiti spremljeni.";
    load();
});

document.getElementById("syncBtn").addEventListener("click", async () => {
    const res = await chrome.runtime.sendMessage({ type: "FORCE_SYNC" });
    document.getElementById("status").textContent = res?.synced
        ? `Sinkronizirano (${res.count ?? 0}).`
        : `Čeka auth/mrežu (${res?.reason || "offline"}).`;
});

document.getElementById("connectBtn").addEventListener("click", async () => {
    const res = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
    const pwaUrl = res?.config?.pwaUrl || "https://drusmrez-projekt.onrender.com";
    const separator = pwaUrl.includes("?") ? "&" : "?";
    await chrome.tabs.create({
        url: `${pwaUrl}${separator}extension_id=${encodeURIComponent(chrome.runtime.id)}`
    });
});

load();
setInterval(() => load(false), 15000);
