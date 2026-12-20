async function load() {
    const res = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
    if (!res) return;
    const { config, stats } = res;

    document.getElementById("videos").textContent =
        `${stats.videosWatched} / ${config.dailyVideoLimit}`;
    document.getElementById("time").textContent =
        `${(stats.watchSeconds / 60).toFixed(1)} / ${config.dailyMinutesLimit} min`;
    document.getElementById("blocked").textContent = String(stats.postBlockAttempts);

    document.getElementById("videoLimit").value = config.dailyVideoLimit;
    document.getElementById("minuteLimit").value = config.dailyMinutesLimit;
    document.getElementById("supabaseUrl").value = config.supabaseUrl || "";
    document.getElementById("supabaseAnonKey").value = config.supabaseAnonKey || "";
    document.getElementById("accessToken").value = config.accessToken || "";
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