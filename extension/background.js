const DEFAULT_CONFIG = {
  dailyVideoLimit: 30,
  dailyMinutesLimit: 25,
  cooldownEveryNVideos: 8,      // pauza svakih X videa
  cooldownSeconds: 20,          // trajanje pauze u sekundama
  maxSwitchesPerMinute: 12,     // anti-rapid-scroll prag
  supabaseUrl: "https://ffaohsmmrggrrdkrjwbn.supabase.co",
  supabaseAnonKey: "sb_publishable_-tQCRPMoPRi_UeRHiAATbA_3bgz728K",
  accessToken: "",              // JWT iz PWA/Supabase Auth (ako je povezano)
  pwaUrl: "https://drusmrez-projekt.onrender.com"
};

function todayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function emptyDayStats(dateKey = todayKey()) {
  return {
    date: dateKey,
    videosWatched: 0,
    watchSeconds: 0,
    switchesTimestamps: [],     // epoch ms zadnjih promjena videa
    cooldownUntil: 0,           // epoch ms
    bypassAttempts: 0,
    postBlockAttempts: 0,
    platforms: {
      youtube_shorts: 0,
      instagram_reels: 0
    },
    dirty: false                // treba li sinkronizirati na backend
  };
}

async function getState() {
  const data = await chrome.storage.local.get(["config", "stats", "pendingEvents"]);
  const config = { ...DEFAULT_CONFIG, ...(data.config || {}) };
  let stats = data.stats || emptyDayStats();

  const currentDay = todayKey();
  if (stats.date !== currentDay) {
    stats = emptyDayStats(currentDay);
    await chrome.storage.local.set({ stats });
  }

  return {
    config,
    stats,
    pendingEvents: Array.isArray(data.pendingEvents) ? data.pendingEvents : []
  };
}

async function enqueueEvent(event) {
  const { pendingEvents } = await getState();
  pendingEvents.push({
    ...event,
    client_timestamp: new Date().toISOString()
  });
  // Ograniči buffer na zadnjih 500 događaja da ne naraste previše offline
  const trimmed = pendingEvents.slice(-500);
  await chrome.storage.local.set({ pendingEvents: trimmed });
}

async function syncToBackend() {
  const { config, stats, pendingEvents } = await getState();
  if (!config.supabaseUrl || !config.supabaseAnonKey || !config.accessToken) {
    return { synced: false, reason: "missing_supabase_auth" };
  }
  if (pendingEvents.length === 0) {
    return { synced: true, count: 0 };
  }

  try {
    const usage = pendingEvents.reduce((totals, event) => {
      if (event.event_type === "video_view") totals.videos += 1;
      if (event.event_type === "watch_tick") totals.seconds += Number(event.seconds_watched || 0);
      if (event.event_type === "post_block_attempt" && event.bypass_attempt) totals.bypasses += 1;
      return totals;
    }, { videos: 0, seconds: 0, bypasses: 0 });

    const res = await fetch(`${config.supabaseUrl}/rest/v1/rpc/increment_usage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": config.supabaseAnonKey,
        "Authorization": `Bearer ${config.accessToken}`,
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
        add_videos: usage.videos,
        add_seconds: usage.seconds,
        add_bypass: usage.bypasses
      })
    });

    if (!res.ok) {
      return { synced: false, reason: `http_${res.status}` };
    }

    await chrome.storage.local.set({
      pendingEvents: [],
      stats: { ...stats, dirty: false }
    });
    return { synced: true, count: pendingEvents.length };
  } catch {
    return { synced: false, reason: "network_error" };
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const { config, stats } = await getState();
  await chrome.storage.local.set({ config, stats });
  chrome.alarms.create("dailyResetAndSync", { periodInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "dailyResetAndSync") {
    await getState(); // automatski resetira ako je novi dan
    await syncToBackend();
  }
});

chrome.runtime.onMessageExternal.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "CONNECT_SESSION") return false;

  const accessToken = message.accessToken;
  if (typeof accessToken !== "string" || !accessToken.trim()) {
    sendResponse({ ok: false, reason: "missing_access_token" });
    return false;
  }

  chrome.storage.local.get("config").then(({ config }) =>
    chrome.storage.local.set({
      config: {
        ...DEFAULT_CONFIG,
        ...(config || {}),
        accessToken
      }
    })
  ).then(() => {
    sendResponse({ ok: true });
  }).catch(() => {
    sendResponse({ ok: false, reason: "storage_error" });
  });

  return true;
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    const { config, stats } = await getState();
    const now = Date.now();

    if (message.type === "GET_STATUS") {
      sendResponse({ config, stats });
      return;
    }

    if (message.type === "UPDATE_CONFIG") {
      const nextConfig = { ...config, ...(message.payload || {}) };
      await chrome.storage.local.set({ config: nextConfig });
      sendResponse({ ok: true, config: nextConfig });
      return;
    }

    if (message.type === "RECORD_VIDEO_VIEW") {
      const platform = message.platform || "unknown";
      const videoId = message.videoId || "";

      // Filtriraj promjene u zadnjih 60s za anti-rapid-scroll
      const recentSwitches = stats.switchesTimestamps.filter((ts) => now - ts < 60_000);
      recentSwitches.push(now);

      const nextVideos = stats.videosWatched + 1;
      const nextPlatforms = {
        ...stats.platforms,
        [platform]: (stats.platforms[platform] || 0) + 1
      };

      let cooldownUntil = stats.cooldownUntil;
      let reason = null;

      if (recentSwitches.length > config.maxSwitchesPerMinute) {
        cooldownUntil = Math.max(cooldownUntil, now + config.cooldownSeconds * 1000);
        reason = "rapid_scroll";
      } else if (
        config.cooldownEveryNVideos > 0 &&
        nextVideos % config.cooldownEveryNVideos === 0
      ) {
        cooldownUntil = Math.max(cooldownUntil, now + config.cooldownSeconds * 1000);
        reason = "periodic_cooldown";
      }

      const nextStats = {
        ...stats,
        videosWatched: nextVideos,
        switchesTimestamps: recentSwitches,
        cooldownUntil,
        platforms: nextPlatforms,
        dirty: true
      };

      await chrome.storage.local.set({ stats: nextStats });
      await enqueueEvent({
        event_type: "video_view",
        platform,
        video_hash: videoId ? String(videoId).slice(0, 16) : null, // bez spremanja punog URL-a/naslova
        cooldown_triggered: reason
      });

      syncToBackend(); // fire-and-forget; ostaje u pendingEvents ako nema mreže
      sendResponse({ config, stats: nextStats, cooldownReason: reason });
      return;
    }

    if (message.type === "RECORD_WATCH_TICK") {
      const deltaSec = Math.max(0, Math.min(30, Number(message.seconds || 0)));
      const nextStats = {
        ...stats,
        watchSeconds: stats.watchSeconds + deltaSec,
        dirty: true
      };
      await chrome.storage.local.set({ stats: nextStats });
      await enqueueEvent({
        event_type: "watch_tick",
        platform: message.platform || "unknown",
        seconds_watched: deltaSec
      });
      syncToBackend();
      sendResponse({ stats: nextStats });
      return;
    }

    if (message.type === "RECORD_BLOCK_ATTEMPT") {
      const isBlockedByDailyLimit =
        stats.videosWatched >= config.dailyVideoLimit ||
        stats.watchSeconds >= config.dailyMinutesLimit * 60;

      const nextStats = {
        ...stats,
        postBlockAttempts: stats.postBlockAttempts + (isBlockedByDailyLimit ? 1 : 0),
        bypassAttempts: stats.bypassAttempts + (message.isBypass ? 1 : 0),
        dirty: true
      };

      await chrome.storage.local.set({ stats: nextStats });
      await enqueueEvent({
        event_type: isBlockedByDailyLimit ? "post_block_attempt" : "cooldown_attempt",
        platform: message.platform || "unknown",
        bypass_attempt: Boolean(message.isBypass)
      });

      sendResponse({ stats: nextStats });
      return;
    }

    if (message.type === "FORCE_SYNC") {
      const result = await syncToBackend();
      sendResponse(result);
      return;
    }
  })();

  return true; // asinkroni sendResponse
});