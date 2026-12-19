// Fetchly: ad blocking for YouTube pages (youtube.com, m.youtube.com, youtube-nocookie.com).
// Runs at document start in the page world. Removes ad data before the player reads it,
// hides ad slots, and skips any video ad that still gets through.
// A newer copy can be downloaded from the releases site (see YouTubeShield.swift).
(() => {
  const h = location.hostname;
  if (!/(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(h)) return;
  if (window.__fetchlyYT) return;
  window.__fetchlyYT = 1;
  if (window.__fetchlyYTOff && window.__fetchlyYTOff()) return;

  const AD_KEYS = ["adPlacements", "adSlots", "playerAds", "adBreakHeartbeatParams", "adBreakParams"];
  const prune = (o, depth) => {
    if (!o || typeof o !== "object" || depth > 6) return o;
    for (const k of AD_KEYS) if (k in o) { try { delete o[k]; } catch (e) {} }
    if (o.playerResponse) prune(o.playerResponse, depth + 1);
    if (Array.isArray(o)) o.forEach((x) => prune(x, depth + 1));
    else for (const k in o) { const v = o[k]; if (v && typeof v === "object" && (k === "response" || k === "playerResponse" || k === "contents" || k === "onResponseReceivedEndpoints")) prune(v, depth + 1); }
    return o;
  };

  // 1. JSON coming from the network.
  const origParse = JSON.parse;
  JSON.parse = function () {
    const r = origParse.apply(this, arguments);
    try { if (r && typeof r === "object" && (r.playerResponse || r.adPlacements || r.playerAds || r.adSlots)) prune(r, 0); } catch (e) {}
    return r;
  };
  const origJson = Response.prototype.json;
  Response.prototype.json = function () {
    return origJson.apply(this, arguments).then((r) => { try { prune(r, 0); } catch (e) {} return r; });
  };

  // 2. Data embedded in the page.
  for (const name of ["ytInitialPlayerResponse", "ytInitialData"]) {
    let v;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        get() { return v; },
        set(x) { v = prune(x, 0); },
      });
    } catch (e) {}
  }

  // 3. Hide ad slots in feeds, search and the watch page.
  const css = [
    "ytd-ad-slot-renderer", "ytd-in-feed-ad-layout-renderer", "ytd-promoted-sparkles-web-renderer",
    "ytd-promoted-video-renderer", "ytd-display-ad-renderer", "ytd-companion-slot-renderer",
    "ytd-action-companion-ad-renderer", "ytd-banner-promo-renderer", "ytd-statement-banner-renderer",
    "ytd-player-legacy-desktop-watch-ads-renderer", "#masthead-ad", "#player-ads", ".ytd-merch-shelf-renderer",
    "ytm-promoted-sparkles-web-renderer", "ytm-promoted-video-renderer", "ytm-companion-ad-renderer",
    "ytm-ad-slot-renderer", "ad-slot-renderer", ".ytp-ad-overlay-container", ".ytp-ad-image-overlay",
    "ytm-rich-item-renderer:has(ad-slot-renderer)", "ytd-rich-item-renderer:has(ytd-ad-slot-renderer)",
  ].join(",") + "{display:none!important}";
  const addStyle = () => {
    if (document.getElementById("__fetchly_yt")) return;
    const s = document.createElement("style");
    s.id = "__fetchly_yt";
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  };
  if (document.documentElement) addStyle(); else document.addEventListener("DOMContentLoaded", addStyle);

  // 4. Fallback: if a video ad still plays, mute it, jump to its end and press Skip.
  let mutedByUs = null;
  const skip = () => {
    const player = document.querySelector(".ad-showing, .ad-interrupting");
    if (!player) {
      // The ad is over: give the sound back to the real video.
      if (mutedByUs) { mutedByUs.muted = false; mutedByUs = null; }
      return;
    }
    const v = player.querySelector("video");
    if (v) {
      if (!v.muted) { v.muted = true; mutedByUs = v; }
      if (isFinite(v.duration) && v.duration > 0 && v.currentTime < v.duration - 0.1) v.currentTime = v.duration;
    }
    const b = document.querySelector(".ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, button[class*='skip']");
    if (b) b.click();
  };
  setInterval(skip, 400);
})();
