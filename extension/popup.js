const accountButton = document.getElementById("connectBtn");
const statusText = document.getElementById("status");
let busy = false;
let refreshId = 0;
async function load(fillSettings = true) {
    const id = ++refreshId;
    const res = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
    if (!res?.stats || id !== refreshId) return;
    const { config, stats, connected } = res;
    accountButton.dataset.connected = String(connected);
    accountButton.textContent = connected ? "Odjava Google računa" : "Poveži Google račun";
    accountButton.disabled = busy;

    document.getElementById("videos").textContent =
        String(stats.videosWatched);
    document.getElementById("time").textContent =
        `${(stats.watchSeconds / 60).toFixed(1)} min`;
    document.getElementById("blocked").textContent = String(stats.postBlockAttempts);

    if (fillSettings) {
        document.getElementById("videoLimit").value = config.dailyVideoLimit;
        document.getElementById("minuteLimit").value = config.dailyMinutesLimit;
    }

    const count = stats.videosWatched + (stats.clubVideos || 0);
    const seconds = stats.watchSeconds + (stats.clubSeconds || 0);
    const format = value => `${Math.floor(value / 60)} min ${value % 60} s`;
    document.getElementById("total").textContent = `${count} / ${config.dailyVideoLimit}`;
    document.getElementById("totalTime").textContent = `${format(seconds)} / ${config.dailyMinutesLimit} min`;
    document.getElementById("club").textContent = stats.clubVideos ?? "—";
    document.getElementById("clubTime").textContent = stats.clubSeconds == null ? "—" : format(stats.clubSeconds);
    document.getElementById("clubStatus").textContent = res.error === "connect"
        ? connected ? "Sesija je istekla. Otvori Focus Club za obnovu veze ili se odjavi."
            : "Poveži Google račun za usklađivanje limita. Prikazani su lokalni podaci."
        : res.error ? "Sinkronizacija nije uspjela. Prikazani su zadnji poznati podaci."
        : count >= config.dailyVideoLimit || seconds >= config.dailyMinutesLimit * 60
            ? "Dnevni limit je dosegnut." : "";
}

document.getElementById("saveBtn").addEventListener("click", async () => {
    const dailyVideoLimit = Math.max(1, Number(document.getElementById("videoLimit").value || 30));
    const dailyMinutesLimit = Math.max(1, Number(document.getElementById("minuteLimit").value || 25));

    const result = await chrome.runtime.sendMessage({
        type: "UPDATE_CONFIG",
        payload: { dailyVideoLimit, dailyMinutesLimit }
    });
    document.getElementById("status").textContent = !result?.ok ? "Provjeri unesene limite."
        : result.error ? "Limiti spremljeni samo lokalno." : "Limiti spremljeni.";
    load();
});

document.getElementById("syncBtn").addEventListener("click", async () => {
    const res = await chrome.runtime.sendMessage({ type: "FORCE_SYNC" });
    document.getElementById("status").textContent = res?.synced
        ? `Sinkronizirano (${res.count ?? 0}).`
        : `Čeka auth/mrežu (${res?.reason || "offline"}).`;
});

accountButton.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    accountButton.disabled = true;
    ++refreshId;
    try {
        if (accountButton.dataset.connected === "true") {
            statusText.textContent = "Odjava u tijeku…";
            const result = await chrome.runtime.sendMessage({ type: "SIGN_OUT" });
            if (!result?.ok) throw new Error();
            statusText.textContent = result.revoked
                ? "Odjavljen je račun iz ScrollGuarda i Focus Cluba."
                : "Odjava spremljena lokalno. Provjeri Focus Club kad se veza obnovi.";
            await load();
        } else {
            await chrome.runtime.sendMessage({ type: "OPEN_FOCUS_CLUB" });
        }
    } catch {
        statusText.textContent = "Promjena računa nije uspjela. Pokušaj ponovno.";
    } finally {
        busy = false;
        accountButton.disabled = false;
    }
});

load();
setInterval(() => !busy && load(false), 15000);
