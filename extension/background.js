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

const clubDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Zagreb", year: "numeric", month: "2-digit", day: "2-digit"
});

function todayKey() {
  return clubDay.format(new Date());
}

// Serialize storage updates and sync so a stale response cannot clear a newer view.
let queue = Promise.resolve();
function schedule(work) {
  const task = queue.then(work);
  queue = task.catch(() => {});
  return task;
}

function totals(stats) {
  return {
    videos: stats.videosWatched + (stats.clubVideos || 0),
    seconds: stats.watchSeconds + (stats.clubSeconds || 0)
  };
}

function atLimit(config, stats) {
  const { videos, seconds } = totals(stats);
  return videos >= config.dailyVideoLimit || seconds >= config.dailyMinutesLimit * 60;
}

async function request(config, path, body) {
  const headers = { apikey: config.supabaseAnonKey, Authorization: `Bearer ${config.accessToken}` };
  if (body) Object.assign(headers, { "Content-Type": "application/json", Prefer: "return=representation" });
  const result = await fetch(config.supabaseUrl + path, {
    method: body ? "PATCH" : "GET", headers, cache: "no-store",
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000)
  });
  if (!result.ok) throw new Error(String(result.status));
  return result.json();
}

// Keep the two sources separate. Only Shorts/Reels generate increment_usage events.
async function refreshLimits() {
  const state = await getState();
  const { config, stats, pendingEvents } = state;
  if (!config.accessToken) return { ...state, error: "connect" };
  try {
    const userId = config.userId || (await request(config, "/auth/v1/user")).id;
    if (!userId) throw new Error("401");
    const id = encodeURIComponent(userId);
    const since = new Date(Date.now() - 25 * 3600000).toISOString();
    const profilePath = "/rest/v1/profiles?id=eq." + id + "&select=daily_video_limit,daily_time_limit_sec";
    const [[profile], usage, rows] = await Promise.all([
      request(config, profilePath),
      request(config, "/rest/v1/daily_usage?user_id=eq." + id +
        "&usage_date=eq." + stats.date + "&select=videos_watched,seconds_watched"),
      request(config, "/rest/v1/video_watch_progress?user_id=eq." + id +
        "&updated_at=gte." + since + "&select=assignment_id,completed,watched_seconds,completed_at,updated_at")
    ]);
    if (!profile) throw new Error("profile");
    // Migrate a pre-existing custom local setting only onto an untouched profile.
    const migrate = (!config.userId || config.firstLink) && profile.daily_video_limit === 30 &&
      profile.daily_time_limit_sec === 1500 &&
      (config.dailyVideoLimit !== 30 || config.dailyMinutesLimit !== 25);
    if (config.pendingLimits || migrate) {
      const updated = await request(config, profilePath, {
        daily_video_limit: config.dailyVideoLimit, daily_time_limit_sec: config.dailyMinutesLimit * 60
      });
      if (!updated.length) throw new Error("profile");
      config.pendingLimits = false;
    } else {
      config.dailyVideoLimit = profile.daily_video_limit;
      config.dailyMinutesLimit = profile.daily_time_limit_sec / 60;
    }
    config.userId = userId;
    delete config.firstLink;
    const assignments = new Map();
    for (const row of rows) {
      if (clubDay.format(new Date(row.completed_at || row.updated_at)) !== stats.date) continue;
      const prior = assignments.get(row.assignment_id);
      if (!prior || (row.completed && !prior.completed) ||
          (row.completed === prior.completed && row.watched_seconds > prior.watched_seconds)) {
        assignments.set(row.assignment_id, row);
      }
    }
    stats.clubVideos = assignments.size;
    stats.clubSeconds = [...assignments.values()].reduce((n, r) => n + r.watched_seconds, 0);
    const unsent = pendingEvents.filter(e => clubDay.format(new Date(e.client_timestamp)) === stats.date);
    const remoteVideos = usage.reduce((n, r) => n + r.videos_watched, 0);
    const remoteSeconds = usage.reduce((n, r) => n + r.seconds_watched, 0);
    stats.videosWatched = Math.max(stats.videosWatched, remoteVideos +
      unsent.filter(e => e.event_type === "video_view").length);
    stats.watchSeconds = Math.max(stats.watchSeconds, remoteSeconds +
      unsent.reduce((n, e) => n + (e.seconds_watched || 0), 0));
    await chrome.storage.local.set({ config, stats });
    return state;
  } catch (error) {
    return { ...state, error: ["401", "403"].includes(error.message) ? "connect" : "offline" };
  }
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
      method: "POST", signal: AbortSignal.timeout(5000),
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

chrome.runtime.onInstalled.addListener(() => schedule(async () => {
  const { config, stats } = await getState();
  await chrome.storage.local.set({ config, stats });
  chrome.alarms.create("dailyResetAndSync", { periodInMinutes: 1 });
}));

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "dailyResetAndSync") {
    await schedule(async () => {
      await syncToBackend();
      await refreshLimits();
    });
  }
});

function clientConfig(config) {
  const { dailyVideoLimit, dailyMinutesLimit, pwaUrl } = config;
  return { dailyVideoLimit, dailyMinutesLimit, pwaUrl };
}

async function disconnect({ config, stats, pendingEvents }) {
  if (!config.accessToken) return { ok: true, revoked: true };
  const origin = config.linkedOrigin || new URL(DEFAULT_CONFIG.pwaUrl).origin;
  // Queue a browser-side sign-out too: revoking the refresh token alone
  // doesn't remove the application's current session from its storage.
  const pendingLogout = { id: crypto.randomUUID(), origin, userId: config.userId };
  const saved = config.userId ? { ["usage:" + config.userId]: { stats, pendingEvents } } : {};
  const guest = (await chrome.storage.local.get("usage:guest"))["usage:guest"];
  await chrome.storage.local.set({
    ...saved, pendingLogout,
    config: { ...DEFAULT_CONFIG, signedOut: true },
    stats: guest?.stats || emptyDayStats(),
    pendingEvents: guest?.pendingEvents || []
  });

  // Also revoke the linked session when there are no open Focus Club tabs.
  let revoked = false;
  try {
    const response = await fetch(config.supabaseUrl + "/auth/v1/logout?scope=local", {
      method: "POST", signal: AbortSignal.timeout(5000),
      headers: { apikey: config.supabaseAnonKey, Authorization: `Bearer ${config.accessToken}` }
    });
    revoked = response.ok;
  } catch {
    // The local disconnect and pending action survive a network failure.
  }
  return { ok: true, revoked };
}

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (!["SESSION_STATUS", "LOGOUT_HANDLED", "CONNECT_SESSION", "REFRESH_SESSION"].includes(message?.type)) {
    return false;
  }
  const origin = sender.origin;
  if (!origin || sender.frameId !== 0) return false;

  schedule(async () => {
    const { config, stats, pendingEvents } = await getState();
    const { pendingLogout } = await chrome.storage.local.get("pendingLogout");
    const pending = pendingLogout?.origin === origin ? pendingLogout : null;
    const linked = Boolean(config.accessToken && config.userId === message.userId &&
      (!config.linkedOrigin || config.linkedOrigin === origin));

    if (message.type === "SESSION_STATUS") {
      return {
        linked,
        logoutId: pending?.id,
        signOut: Boolean(pending && message.userId && (!pending.userId || pending.userId === message.userId))
      };
    }
    if (message.type === "LOGOUT_HANDLED") {
      if (pending && pending.id === message.logoutId) {
        await chrome.storage.local.remove("pendingLogout");
      }
      return { ok: true };
    }

    const accessToken = message.accessToken;
    const refresh = message.type === "REFRESH_SESSION";
    if (pending || (refresh && !linked) || typeof accessToken !== "string" || !accessToken.trim()) {
      return { ok: false };
    }
    if (linked && config.accessToken === accessToken) return { ok: true };
    const user = await request({ ...config, accessToken }, "/auth/v1/user");
    if (!user.id || (refresh && config.userId !== user.id)) return { ok: false };

    const updates = {};
    if (config.signedOut || (config.userId && config.userId !== user.id)) {
      // Only restore the incoming account's own queued events and counters.
      const key = "usage:" + user.id;
      const previous = (await chrome.storage.local.get(key))[key];
      updates["usage:" + (config.userId || "guest")] = { stats, pendingEvents };
      updates.stats = previous?.stats || emptyDayStats();
      updates.pendingEvents = previous?.pendingEvents || [];
      if (config.userId) {
        config.pendingLimits = false;
        config.dailyVideoLimit = DEFAULT_CONFIG.dailyVideoLimit;
        config.dailyMinutesLimit = DEFAULT_CONFIG.dailyMinutesLimit;
      }
    }
    if (!config.userId && !config.signedOut) config.firstLink = true;
    delete config.signedOut;
    config.linkedOrigin = origin;
    config.userId = user.id;
    await chrome.storage.local.set({ ...updates, config: { ...config, accessToken } });
    await refreshLimits();
    return { ok: true };
  }).then(sendResponse, () => sendResponse({ ok: false, reason: "connection_failed" }));
  return true;
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  schedule(async () => {
    const state = ["GET_STATUS", "RECORD_VIDEO_VIEW"].includes(message.type)
      ? await refreshLimits() : await getState();
    const { config, stats } = state;
    const now = Date.now();

    if (message.type === "GET_STATUS") {
      sendResponse({ config: clientConfig(config), stats, connected: Boolean(config.accessToken), error: state.error });
      return;
    }

    if (message.type === "SIGN_OUT") {
      sendResponse(await disconnect(state));
      return;
    }

    if (message.type === "OPEN_FOCUS_CLUB") {
      const url = new URL(DEFAULT_CONFIG.pwaUrl);
      url.searchParams.set("extension_id", chrome.runtime.id);
      await chrome.tabs.create({ url: url.href });
      sendResponse({ ok: true });
      return;
    }

    if (message.type === "UPDATE_CONFIG") {
      const { dailyVideoLimit, dailyMinutesLimit } = message.payload;
      if (![dailyVideoLimit, dailyMinutesLimit].every(n => Number.isInteger(n) && n > 0)) {
        sendResponse({ ok: false });
        return;
      }
      const nextConfig = { ...config, dailyVideoLimit, dailyMinutesLimit, pendingLimits: true };
      await chrome.storage.local.set({ config: nextConfig });
      const refreshed = await refreshLimits();
      sendResponse({ ok: true, error: refreshed.error });
      return;
    }

    if (message.type === "RECORD_VIDEO_VIEW") {
      if (atLimit(config, stats)) {
        sendResponse({ config: clientConfig(config), stats, blocked: true });
        return;
      }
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
        lastView: message.viewId,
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

      await syncToBackend();
      sendResponse({ config: clientConfig(config), stats: nextStats, cooldownReason: reason });
      return;
    }

    if (message.type === "RECORD_WATCH_TICK") {
      const remaining = config.dailyMinutesLimit * 60 - totals(stats).seconds;
      const deltaSec = Math.max(0, Math.min(remaining, 30, Number(message.seconds || 0)));
      if (!deltaSec || (atLimit(config, stats) && message.viewId !== stats.lastView)) {
        sendResponse({ stats });
        return;
      }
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
      await syncToBackend();
      sendResponse({ stats: nextStats });
      return;
    }

    if (message.type === "RECORD_BLOCK_ATTEMPT") {
      const isBlockedByDailyLimit = atLimit(config, stats);

      const nextStats = {
        ...stats,
        postBlockAttempts: stats.postBlockAttempts + (isBlockedByDailyLimit ? 1 : 0),
        bypassAttempts: stats.bypassAttempts + (isBlockedByDailyLimit ? 1 : 0),
        dirty: true
      };

      await chrome.storage.local.set({ stats: nextStats });
      await enqueueEvent({
        event_type: isBlockedByDailyLimit ? "post_block_attempt" : "cooldown_attempt",
        platform: message.platform || "unknown",
        bypass_attempt: isBlockedByDailyLimit
      });

      await syncToBackend();
      sendResponse({ stats: nextStats });
      return;
    }

    if (message.type === "FORCE_SYNC") {
      const result = await syncToBackend();
      sendResponse(result);
      return;
    }
  }).catch(() => sendResponse({ error: "storage_error" }));

  return true; // asinkroni sendResponse
});
