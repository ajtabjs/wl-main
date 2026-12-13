// Client-side bridge injected into every HTML page.
//
// It rewrites every bonk.io / bonk2.io request through the Worker:
//   fetch / XHR / sendBeacon / EventSource -> <proxy>/__proxy?url=...
//   WebSocket                                -> <proxy>/__ws?url=...
//
// <proxy> is the same origin by default (Worker serves the rip itself). When the
// rip is hosted statically elsewhere, __config.js sets window.BONK_PROXY_ORIGIN
// to the Worker URL and every relayed request crosses origins instead. A list in
// window.BONK_PROXY_ORIGINS is tried in order and the first relay that answers
// becomes sticky.
//
// lngtd.com serves the analytics/build loader. Its loader injects a
// protocol-relative <script src="//lngtd.com/...">, which on an http:// page
// resolves to http:// and is refused by the CDN. Scripts are upgraded to https
// before insertion and routed through a relay when one is available.
//
// If the WebSocket relay cannot reach a game server (TLS, plan limits, IP
// blocks), the next attempt goes directly to the official server so the game
// still connects on networks where bonk.io is reachable.
(() => {
  if (window.__BONK_PROXY__) return;
  window.__BONK_PROXY__ = true;

  const SELF = location.host;
  const ZONES = /(^|\.)(bonk2?\.io|multiplayer\.gg)$/i;
  const LNGTD = /(^|\.)lngtd\.com$/i;
  const HTTP_PREFIX = '/__proxy?url=';
  const WS_PREFIX = '/__ws?url=';

  const trimOrigin = (value) => {
    const origin = String(value || '').trim().replace(/\/+$/, '');
    return location.protocol === 'https:' ? (window.BONK_HTTPS_RELAYS?.[origin] || origin) : origin;
  };
  const unique = (values) => {
    const out = [];
    for (const raw of values) {
      const value = trimOrigin(raw);
      if (value && !out.includes(value)) out.push(value);
    }
    return out;
  };
  const asWs = (origin) => origin.replace(/^http/i, 'ws');

  // Accept both the documented single origin and an ordered fallback list.
  const HTTP_ORIGINS = unique([
    ...(Array.isArray(window.BONK_PROXY_ORIGINS) ? window.BONK_PROXY_ORIGINS : []),
    window.BONK_PROXY_ORIGIN,
  ]);
  const WS_ORIGINS = unique([
    ...(Array.isArray(window.BONK_WS_ORIGINS) ? window.BONK_WS_ORIGINS : []),
    window.BONK_WS_ORIGIN,
  ]).map(asWs);
  // The Worker/Node deployment marks itself, so lngtd can use the same-origin
  // relay even with an empty __config.js.
  const HAS_RELAY = HTTP_ORIGINS.length > 0 || window.BONK_RELAY === true;

  let httpIndex = 0;
  let wsIndex = 0;
  let wsDirect = false;
  const proxiesFailed = () => {
    const owner = window.parent || window;
    if (owner.__BONK_FAILURE_ALERTED__) return;
    owner.__BONK_FAILURE_ALERTED__ = true;
    owner.alert("all proxies failed to load! please make an issue on the discord <3");
  };

  const absolute = (u) => {
    try { return new URL(String(u), location.href); } catch { return null; }
  };

  const wsRelayOrigin = (index) => {
    if (WS_ORIGINS[index]) return WS_ORIGINS[index];
    if (HTTP_ORIGINS[index]) return asWs(HTTP_ORIGINS[index]);
    return asWs(location.origin);
  };

  // Relay candidates for an HTTP URL, in preference order. `idx` identifies the
  // entry in HTTP_ORIGINS, or -1 for a direct (non-relayed) URL.
  const httpCandidates = (u) => {
    const x = absolute(u);
    if (!x || x.host === SELF) return [];
    if (x.protocol !== 'http:' && x.protocol !== 'https:') return [];

    if (LNGTD.test(x.hostname)) {
      if (x.protocol === 'http:') x.protocol = 'https:';
      if (x.protocol !== 'https:') return [];
      // On a pure static host there is no relay to call: load lngtd directly
      // over https, which is valid from both http:// and https:// pages.
      if (!HAS_RELAY) return [{ url: x.href, idx: -1, credentials: 'omit' }];
      const origins = HTTP_ORIGINS.length ? HTTP_ORIGINS : [location.origin];
      return origins.map((origin, idx) => ({
        url: origin + HTTP_PREFIX + encodeURIComponent(x.href),
        idx,
        credentials: 'include',
      }));
    }

    if (!ZONES.test(x.hostname) && x.hostname !== "hitbox.io") return [];
    const origins = HTTP_ORIGINS.length ? HTTP_ORIGINS : [location.origin];
    return origins.map((origin, idx) => ({
      url: origin + HTTP_PREFIX + encodeURIComponent(x.href),
      idx,
      credentials: 'include',
    }));
  };

  const orderedHttpCandidates = (u) => {
    const all = httpCandidates(u);
    if (all.length < 2) return all;
    const start = Math.min(httpIndex, all.length - 1);
    return all.slice(start).concat(all.slice(0, start));
  };

  const httpTarget = (u) => {
    const all = httpCandidates(u);
    return all.length ? all[Math.min(httpIndex, all.length - 1)].url : null;
  };

  const wsCandidates = (u) => {
    const x = absolute(u);
    if (!x || !ZONES.test(x.hostname) || x.host === SELF) return [];
    if (x.protocol !== 'ws:' && x.protocol !== 'wss:') return [];
    if (wsDirect) return [];
    const count = Math.max(WS_ORIGINS.length, HTTP_ORIGINS.length, 1);
    const out = [];
    for (let i = 0; i < count; i++) out.push(wsRelayOrigin(i));
    return out.map((origin) => origin + WS_PREFIX + encodeURIComponent(x.href));
  };

  // ---- fetch -------------------------------------------------------------
  const nativeFetch = window.fetch.bind(window);

  const fetchAttempt = (input, init, candidates, attempt) => {
    const pick = candidates[attempt];
    const credentials = pick.credentials || 'include';
    let promise;
    try {
      if (input instanceof Request) {
        const copy = input.clone();
        promise = nativeFetch(new Request(pick.url, {
          method: copy.method,
          headers: copy.headers,
          body: copy.body,
          mode: 'cors',
          credentials,
          redirect: copy.redirect,
          signal: copy.signal,
          duplex: 'half',
        }));
      } else {
        promise = nativeFetch(pick.url, Object.assign({}, init || {}, {
          mode: 'cors',
          credentials,
        }));
      }
    } catch {
      promise = nativeFetch(pick.url);
    }

    let timeout;
    const deadline = new Promise((resolve, reject) => {
      timeout = setTimeout(() => reject(new Error('relay timed out')), 15000);
    });
    return Promise.race([promise, deadline]).finally(() => clearTimeout(timeout)).then((response) => {
      const retryable = response && (response.status === 502 || response.status === 503 || response.status === 504);
      if (retryable && attempt + 1 < candidates.length) {
        return fetchAttempt(input, init, candidates, attempt + 1);
      }
      if (retryable) proxiesFailed();
      if (pick.idx >= 0) { httpIndex = pick.idx; wsIndex = pick.idx; }
      return response;
    }, (error) => {
      if (attempt + 1 < candidates.length) return fetchAttempt(input, init, candidates, attempt + 1);
      if (pick.idx >= 0) proxiesFailed();
      throw error;
    });
  };

  window.fetch = function (input, init) {
    let url = null;
    if (typeof input === 'string' || input instanceof URL) url = String(input);
    else if (input instanceof Request) url = input.url;

    const candidates = url ? orderedHttpCandidates(url) : [];
    if (!candidates.length) return nativeFetch(input, init);
    return fetchAttempt(input, init, candidates, 0);
  };

  // ---- XMLHttpRequest ----------------------------------------------------
  const xhrOpen = XMLHttpRequest.prototype.open;
  const xhrSend = XMLHttpRequest.prototype.send;
  const proxiedXhr = new WeakSet();
  const xhrState = new WeakMap();

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    const candidates = orderedHttpCandidates(url);
    const state = {
      method,
      rest,
      candidates,
      attempt: 0,
      credentials: candidates[0]?.credentials || 'include',
    };
    xhrState.set(this, state);
    if (candidates.length) proxiedXhr.add(this);
    return xhrOpen.call(this, method, (candidates[0] || { url }).url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    const state = xhrState.get(this);
    if (proxiedXhr.has(this)) {
      try { this.withCredentials = state?.credentials === 'include'; } catch {}
    }
    if (state && state.candidates.length > 1) {
      this.addEventListener('error', () => {
        if (state.attempt + 1 >= state.candidates.length) { proxiesFailed(); return; }
        state.attempt++;
        state.credentials = state.candidates[state.attempt].credentials || 'include';
        try { this.withCredentials = state.credentials === 'include'; } catch {}
        xhrOpen.call(this, state.method, state.candidates[state.attempt].url, ...state.rest);
        xhrSend.apply(this, args);
      });
    }
    if (state && state.candidates.length) {
      this.addEventListener('load', () => {
        const pick = state.candidates[state.attempt];
        if (pick && pick.idx >= 0) httpIndex = pick.idx;
      }, { once: true });
    }
    return xhrSend.apply(this, args);
  };

  // ---- WebSocket ---------------------------------------------------------
  const NativeWS = window.WebSocket;
  function ProxyWS(url, protocols) {
    const candidates = wsCandidates(url);
    const direct = candidates.length ? candidates[Math.min(wsIndex, candidates.length - 1)] : null;
    let socket;
    if (protocols === undefined) socket = new NativeWS(direct || url);
    else socket = new NativeWS(direct || url, protocols);

    if (direct) {
      let opened = false;
      let failedOnce = false;
      const failed = () => {
        if (opened || failedOnce) return;
        failedOnce = true;
        if (wsIndex + 1 < candidates.length) wsIndex++;
        else { wsDirect = true; proxiesFailed(); }
      };
      socket.addEventListener('open', () => { opened = true; });
      socket.addEventListener('error', failed);
      socket.addEventListener('close', (event) => {
        if (event.code === 1006 || event.code === 1011) opened = false;
        failed();
      });
    }
    return socket;
  }
  ProxyWS.prototype = NativeWS.prototype;
  ProxyWS.CONNECTING = NativeWS.CONNECTING;
  ProxyWS.OPEN = NativeWS.OPEN;
  ProxyWS.CLOSING = NativeWS.CLOSING;
  ProxyWS.CLOSED = NativeWS.CLOSED;
  window.WebSocket = ProxyWS;

  // ---- lngtd script insertion -------------------------------------------
  // The loader does createElement('script') + head.appendChild(script), so the
  // URL is upgraded/routed here, before the browser starts the request.
  const fixScript = (node) => {
    if (!node || node.nodeType !== 1) return;
    if (String(node.tagName || '').toUpperCase() !== 'SCRIPT') return;
    const raw = node.getAttribute && node.getAttribute('src');
    if (!raw) return;
    const x = absolute(raw);
    if (!x || !LNGTD.test(x.hostname)) return;
    const mapped = httpTarget(x.href);
    if (mapped && mapped !== raw) node.setAttribute('src', mapped);
  };

  if (typeof Node === 'function') {
    const appendChild = Node.prototype.appendChild;
    const insertBefore = Node.prototype.insertBefore;
    Node.prototype.appendChild = function (node) {
      fixScript(node);
      return appendChild.call(this, node);
    };
    Node.prototype.insertBefore = function (node, ref) {
      fixScript(node);
      return insertBefore.call(this, node, ref);
    };
  }

  // index.html asks for the lngtd loader from here instead of a parser-inserted
  // tag, so relay deployments can carry it too.
  if (window.BONK_LNGTD) {
    const loader = document.createElement('script');
    loader.async = true;
    loader.src = httpTarget('https://lngtd.com/bonk.js') || 'https://lngtd.com/bonk.js';
    document.head.appendChild(loader);
  }

  // ---- EventSource -------------------------------------------------------
  const NativeES = window.EventSource;
  if (NativeES) {
    function ProxyES(url, config) {
      return new NativeES(httpTarget(url) || url, config);
    }
    ProxyES.prototype = NativeES.prototype;
    window.EventSource = ProxyES;
  }

  // ---- sendBeacon --------------------------------------------------------
  if (navigator.sendBeacon) {
    const nativeBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (url, data) {
      return nativeBeacon(httpTarget(url) || url, data);
    };
  }

  // ---- expose diagnostics ------------------------------------------------
  window.__bonk = {
    proxy: true,
    get relayOrigins() { return HTTP_ORIGINS.slice(); },
    get relayIndex() { return httpIndex; },
    get directWebSockets() { return wsDirect; },
    reset() { wsDirect = false; wsIndex = 0; httpIndex = 0; },
  };
})();
