// Anonymous website statistics for transcribr.fisheggs.au.
//
// Counts page visits and which installer is downloaded, so we know how many
// people find and use the site. It is privacy-respecting: no accounts, no
// cookies, no advertising, and nothing about your recordings or transcripts.
// A random id is kept only in this browser's localStorage (the web stand-in
// for an app's install id), the only identifier sent; the shared Fisheggs
// stats service (https://stats.fisheggs.au) adds the country from the
// connection and no finer location, and keeps no IP address. Do Not Track and
// Global Privacy Control are honoured: with either on, nothing is sent.
(function () {
  "use strict";
  var APP = "transcribr";
  var ENDPOINT = "https://stats.fisheggs.au/e";

  if (navigator.doNotTrack === "1" || window.doNotTrack === "1" ||
      navigator.msDoNotTrack === "1" || navigator.globalPrivacyControl === true) return;

  var KEY = "fe.stats.install", id, fresh = false;
  try {
    id = localStorage.getItem(KEY);
    if (!id) { id = uuid(); localStorage.setItem(KEY, id); fresh = true; }
  } catch (e) { return; } // storage blocked (strict private mode): don't invent a per-visit id

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }
  function send(events) {
    try {
      fetch(ENDPOINT, {
        method: "POST", mode: "cors", keepalive: true,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          app: APP, install: id, platform: "web",
          locale: navigator.language || "", tz: -new Date().getTimezoneOffset(),
          events: events,
        }),
      });
    } catch (e) { /* statistics never get in the way */ }
  }
  function page() {
    var p = location.pathname.replace(/\/+$/, "") || "/";
    if (p === "/" || p === "/index.html") return "home";
    return (p.replace(/^\//, "").replace(/\.html$/, "").replace(/[^\w.:/-]/g, "-").slice(0, 40)) || "home";
  }

  // The page open: first_open on the first ever visit, then session_start and the page viewed.
  var now = Date.now(), open = [];
  if (fresh) open.push({ name: "first_open", ts: now });
  open.push({ name: "session_start", ts: now });
  open.push({ name: "screen_view", ts: now, params: { screen: page() } });
  send(open);

  // A download click. The installer's file name says which system it is for.
  function wire() {
    ["dl-arm64", "dl-x86_64", "dl-win", "hero-download"].forEach(function (slotId) {
      var el = document.getElementById(slotId);
      if (!el) return;
      el.addEventListener("click", function () {
        var href = el.getAttribute("href") || "";
        if (href.indexOf("/download/") === -1) return; // still points at the releases page: not a file
        var file = (href.split("/").pop() || "").split("?")[0];
        var os = "mac", arch = "";
        if (/-arm64\.pkg$/i.test(file)) { os = "mac"; arch = "arm64"; }
        else if (/-x86_64\.pkg$/i.test(file)) { os = "mac"; arch = "x86_64"; }
        else if (/\.exe$/i.test(file)) { os = "windows"; arch = "x86_64"; }
        else if (slotId === "dl-win") { os = "windows"; }
        var params = { os: os, asset: file };
        if (arch) params.arch = arch;
        send([{ name: "web_download", ts: Date.now(), params: params }]);
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})();
