// electron/steam/steamFetch.js
// Ported to CommonJS

const { setTimeout: sleep } = require('timers/promises');

const DEFAULT_TIMEOUT_MS = 5000;
const MAX_RETRIES = 2;
const BACKOFF_BASE_MS = 250;
const CACHE_TTL_MS = 60 * 1000;

const cache = new Map();

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function cacheSet(key, data, ttl = CACHE_TTL_MS) {
  cache.set(key, { expires: Date.now() + ttl, data });
}

async function steamFetch(url, options = {}) {
  const { timeout = DEFAULT_TIMEOUT_MS, retries = MAX_RETRIES, cacheKey, cacheTtl, forceRefresh = false } = options;
  
  if (cacheKey && !forceRefresh) {
    const cached = cacheGet(cacheKey);
    if (cached) {
      return { ok: true, status: 200, cached: true, data: cached };
    }
  }

  let attempt = 0;
  let lastError = null;

  while (attempt <= retries) {
    attempt++;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(t);

      if (!response.ok) {
        if (response.status >= 500 && response.status < 600 && attempt <= retries) {
          await sleep(BACKOFF_BASE_MS * Math.pow(2, attempt - 1));
          continue;
        }
        const text = await response.text().catch(() => '');
        return { ok: false, status: response.status, error: text || response.statusText };
      }

      const data = await response.json();
      if (cacheKey) {
        cacheSet(cacheKey, data, cacheTtl || CACHE_TTL_MS);
      }
      return { ok: true, status: response.status, data };
    } catch (err) {
      clearTimeout(t);
      lastError = err;
      if (attempt <= retries) {
        await sleep(BACKOFF_BASE_MS * Math.pow(2, attempt - 1));
        continue;
      }
      return { ok: false, status: 0, error: err.message || 'Network error' };
    }
  }
  return { ok: false, status: 0, error: lastError ? lastError.message : 'Unknown error' };
}

function buildFriendsListUrl(apiKey, steamId) {
  const url = new URL('https://api.steampowered.com/ISteamUser/GetFriendList/v1/');
  url.searchParams.append('key', apiKey);
  url.searchParams.append('steamid', steamId);
  url.searchParams.append('relationship', 'friend');
  return url.toString();
}

function buildPlayerSummariesUrl(apiKey, steamIds) {
  const url = new URL('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/');
  url.searchParams.append('key', apiKey);
  url.searchParams.append('steamids', (Array.isArray(steamIds) ? steamIds : [steamIds]).join(','));
  return url.toString();
}

async function fetchFriends(apiKey, steamId) {
  const url = buildFriendsListUrl(apiKey, steamId);
  const cacheKey = `friends:${steamId}`;
  return steamFetch(url, { cacheKey, cacheTtl: CACHE_TTL_MS });
}

async function fetchPlayerSummaries(apiKey, steamIds) {
  const ids = Array.isArray(steamIds) ? steamIds : [steamIds];
  const url = buildPlayerSummariesUrl(apiKey, ids);
  const cacheKey = `players:${ids.sort().join(',')}`;
  return steamFetch(url, { cacheKey, cacheTtl: CACHE_TTL_MS });
}

module.exports = {
  steamFetch,
  buildFriendsListUrl,
  buildPlayerSummariesUrl,
  fetchFriends,
  fetchPlayerSummaries
};
