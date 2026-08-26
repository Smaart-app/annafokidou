(function () {
  "use strict";

  const endpoint = "/.netlify/functions/analytics";
  const browserKey = "af_analytics_browser_v2";
  const visitKey = "af_analytics_visit_v2";
  const visitTimeoutMs = 30 * 60 * 1000;
  const flushIntervalMs = 30 * 1000;

  let visit = getVisit();
  let activeSeconds = Number(visit.activeSeconds) || 0;
  let maximumScrollDepth = 0;
  let lastTickAt = Date.now();
  let lastFlushSignature = "";
  const sections = new Set(Array.isArray(visit.sections) ? visit.sections : []);
  const pages = new Set(Array.isArray(visit.pages) ? visit.pages : []);
  const outboundLinks = new Set(Array.isArray(visit.outboundLinks) ? visit.outboundLinks : []);

  function randomId() {
    return window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function storageGet(storage, key) {
    try {
      return storage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function storageSet(storage, key, value) {
    try {
      storage.setItem(key, value);
    } catch (error) {
      // Analytics must never interfere with the portfolio experience.
    }
  }

  function getBrowserId() {
    const existing = storageGet(window.localStorage, browserKey);
    if (existing) return existing;

    const next = randomId();
    storageSet(window.localStorage, browserKey, next);
    return next;
  }

  function getUtm() {
    const params = new URLSearchParams(window.location.search);
    return {
      source: params.get("utm_source") || "",
      medium: params.get("utm_medium") || "",
      campaign: params.get("utm_campaign") || "",
      content: params.get("utm_content") || "",
      term: params.get("utm_term") || "",
    };
  }

  function getVisit() {
    const now = Date.now();
    const stored = storageGet(window.localStorage, visitKey);

    if (stored) {
      try {
        const existing = JSON.parse(stored);
        const lastSeenAt = new Date(existing.lastSeenAt || 0).getTime();
        if (existing.id && Number.isFinite(lastSeenAt) && now - lastSeenAt < visitTimeoutMs) {
          return existing;
        }
      } catch (error) {
        // Start a fresh visit if the saved value is invalid.
      }
    }

    return {
      id: randomId(),
      browserId: getBrowserId(),
      startedAt: new Date(now).toISOString(),
      lastSeenAt: new Date(now).toISOString(),
      activeSeconds: 0,
      entryPath: window.location.pathname,
      entryTitle: document.title,
      entryReferrer: document.referrer || "",
      entryUtm: getUtm(),
      sections: [],
      pages: [],
      outboundLinks: [],
    };
  }

  function saveVisitLocally() {
    visit.lastSeenAt = new Date().toISOString();
    visit.activeSeconds = activeSeconds;
    visit.sections = [...sections];
    visit.pages = [...pages];
    visit.outboundLinks = [...outboundLinks];
    storageSet(window.localStorage, visitKey, JSON.stringify(visit));
  }

  function getScrollDepth() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    const documentHeight = Math.max(
      document.body.scrollHeight,
      document.documentElement.scrollHeight,
      document.body.offsetHeight,
      document.documentElement.offsetHeight
    );

    if (documentHeight <= viewportHeight) return 100;
    return Math.min(100, Math.round(((scrollTop + viewportHeight) / documentHeight) * 100));
  }

  function updateActiveTime() {
    const now = Date.now();
    const elapsedSeconds = Math.max(0, Math.min(5, Math.round((now - lastTickAt) / 1000)));
    if (document.visibilityState === "visible" && document.hasFocus()) {
      activeSeconds += elapsedSeconds;
    }
    lastTickAt = now;
    maximumScrollDepth = Math.max(maximumScrollDepth, getScrollDepth());
  }

  function visitPayload(ended) {
    updateActiveTime();
    pages.add(window.location.pathname || "/");
    saveVisitLocally();

    return {
      eventType: "visit_update",
      occurredAt: new Date().toISOString(),
      visit: {
        id: visit.id,
        browserId: visit.browserId || getBrowserId(),
        startedAt: visit.startedAt,
        lastSeenAt: visit.lastSeenAt,
        endedAt: ended ? new Date().toISOString() : "",
        activeSeconds,
        entry: {
          path: visit.entryPath || "/",
          title: visit.entryTitle || document.title,
          referrer: visit.entryReferrer || "",
          utm: visit.entryUtm || {},
        },
        pages: [...pages],
        sections: [...sections],
        outboundLinks: [...outboundLinks],
        maximumScrollDepth,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight,
        },
        screen: {
          width: window.screen?.width || 0,
          height: window.screen?.height || 0,
        },
        language: navigator.language || "",
        mobileHint: Boolean(navigator.userAgentData?.mobile),
      },
    };
  }

  function flush(useBeacon, ended) {
    const payloadObject = visitPayload(ended);
    const signature = JSON.stringify(payloadObject.visit);
    if (!ended && signature === lastFlushSignature) return;
    lastFlushSignature = signature;

    const payload = JSON.stringify(payloadObject);
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, new Blob([payload], { type: "application/json" }));
      return;
    }

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: useBeacon === true,
    }).catch(() => {});
  }

  function trackSections() {
    const elements = [...document.querySelectorAll("main section[id]")];
    if (!elements.length) return;

    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => sections.add(element.id));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        let changed = false;
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35 && !sections.has(entry.target.id)) {
            sections.add(entry.target.id);
            changed = true;
          }
        });
        if (changed) saveVisitLocally();
      },
      { threshold: [0.35] }
    );

    elements.forEach((element) => observer.observe(element));
  }

  function trackLink(event) {
    const link = event.target.closest("a");
    if (!link) return;

    const href = link.href || "";
    if (!href) return;

    try {
      const url = new URL(href, window.location.href);
      const isPortfolioAction = link.classList.contains("project-link") || link.classList.contains("contact-link");
      const isDocument = /\.pdf$/i.test(url.pathname);
      if (url.origin !== window.location.origin || isPortfolioAction || isDocument) {
        const project = link.closest(".project");
        const projectTitle = project?.querySelector("h3")?.textContent.trim() || "";
        const label = link.textContent.trim().replace(/\s+/g, " ");
        const destination = url.origin === window.location.origin
          ? url.pathname.split("/").pop()
          : url.hostname.replace(/^www\./, "");
        outboundLinks.add([projectTitle, label, destination].filter(Boolean).join(" · "));
        saveVisitLocally();
        flush(true, false);
      }
    } catch (error) {
      // Ignore non-URL links.
    }
  }

  function boot() {
    pages.add(window.location.pathname || "/");
    maximumScrollDepth = getScrollDepth();
    trackSections();
    saveVisitLocally();
    flush(false, false);

    document.addEventListener("click", trackLink);
    document.addEventListener("scroll", () => {
      maximumScrollDepth = Math.max(maximumScrollDepth, getScrollDepth());
    }, { passive: true });

    window.setInterval(updateActiveTime, 1000);
    window.setInterval(() => flush(false, false), flushIntervalMs);

    document.addEventListener("visibilitychange", () => {
      updateActiveTime();
      if (document.visibilityState === "hidden") flush(true, false);
    });
    window.addEventListener("pagehide", () => flush(true, true));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
