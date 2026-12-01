(function () {
  "use strict";

  var doc = document;
  var $ = function (id) { return doc.getElementById(id); };
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) {}

  /* ---------- Countdown (Kazakhstan, UTC+5) ---------- */
  // 19 December 2026, 17:00 at UTC+5. The explicit offset keeps it correct in any viewer time zone.
  var TARGET = Date.parse("2026-12-19T17:00:00+05:00");
  var cd = { d: $("cd-d"), h: $("cd-h"), m: $("cd-m"), s: $("cd-s"), note: $("cd-note") };
  var lastSec = -1;

  function pad(n) { return n < 10 ? "0" + n : String(n); }

  function tick() {
    var diff = TARGET - Date.now();
    if (diff < 0) diff = 0;
    var total = Math.floor(diff / 1000);
    if (total !== lastSec) {
      lastSec = total;
      cd.d.textContent = pad(Math.floor(total / 86400));
      cd.h.textContent = pad(Math.floor((total % 86400) / 3600));
      cd.m.textContent = pad(Math.floor((total % 3600) / 60));
      cd.s.textContent = pad(total % 60);
      if (diff === 0 && cd.note) cd.note.textContent = "Той күні келді!";
    }
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  }
  tick();

  /* ---------- Envelope sequence ---------- */
  var intro = $("intro"), env = $("envelope"), camera = $("camera"), card = $("card");
  var veil = $("veil"), site = $("site"), music = $("music");
  var opened = false;

  function later(fn, ms) { return window.setTimeout(fn, ms); }

  function zoomToCard() {
    var r = card.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    var S = Math.min((vw * 0.94) / r.width, (vh * 0.9) / r.height);
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var tx = vw / 2 - S * cx, ty = vh / 2 - S * cy;
    camera.classList.add("zooming");
    camera.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + S + ")";
  }

  function finish() {
    intro.hidden = true;
    doc.documentElement.classList.remove("is-locked");
    site.inert = false;
    site.removeAttribute("inert");
    window.scrollTo(0, 0);
    music.hidden = false;
    site.classList.add("ready");
    startObservers();
    requestAnimationFrame(function () { veil.classList.remove("on"); });
  }

  function openInvitation() {
    if (opened) return;
    opened = true;
    env.setAttribute("aria-disabled", "true");
    intro.classList.add("is-open");

    intro.classList.add("s-press");                                   // seal presses
    later(function () { intro.classList.remove("s-press"); intro.classList.add("s-break"); }, 450);
    later(function () { intro.classList.add("s-open"); }, 1050);      // flap opens (1.6 s)
    later(function () { intro.classList.add("s-flapback"); }, 2750);  // flap settles behind the card
    later(function () { intro.classList.add("s-rise"); }, 2850);      // card slides up (1.8 s)
    if (reduce) {                                                     // no camera zoom, softer hand-off
      later(function () { veil.classList.add("on"); }, 5000);
      later(finish, 6100);
      return;
    }
    later(zoomToCard, 4900);                                          // camera moves in (2 s)
    later(function () { veil.classList.add("on"); }, 6300);           // ivory dissolve (1 s)
    later(finish, 7400);
  }
  intro.addEventListener("click", openInvitation);
  intro.addEventListener("touchend", function (e) { if (!opened) { e.preventDefault(); openInvitation(); } }, { passive: false });

  /* ---------- Scroll reveals ---------- */
  var observersStarted = false;
  function startObservers() {
    if (observersStarted) return;
    observersStarted = true;

    // stagger text reveals within each section
    var sections = site.querySelectorAll("section");
    for (var i = 0; i < sections.length; i++) {
      var items = sections[i].querySelectorAll(".rv");
      for (var j = 0; j < items.length; j++) {
        items[j].style.setProperty("--d", Math.min(j * 0.14, 0.9).toFixed(2) + "s");
      }
    }

    var targets = site.querySelectorAll(".rv, .rv-img, .rv-stage");
    if (!("IntersectionObserver" in window)) {
      for (var k = 0; k < targets.length; k++) targets[k].classList.add("in");
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var el = e.target;
          io.unobserve(el);
          var img = el.querySelector("img");
          // reveal only once the photo is decoded, so it never pops in half-loaded
          var go = function () { el.classList.add("in"); };
          if (img && img.decode) { img.decode().then(go, go); } else { go(); }
        });
      }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
      for (var n = 0; n < targets.length; n++) io.observe(targets[n]);
    }
    initParallax();
  }

  /* ---------- Gentle parallax inside photo masks ---------- */
  function initParallax() {
    if (reduce) return;
    var pars = Array.prototype.slice.call(site.querySelectorAll(".par"));
    var ticking = false;

    function update() {
      ticking = false;
      var vh = window.innerHeight;
      for (var i = 0; i < pars.length; i++) {
        var host = pars[i].parentNode;
        var r = host.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) continue;
        var p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2);
        if (p > 1) p = 1; else if (p < -1) p = -1;
        var amp = r.height * 0.045;
        pars[i].style.transform = "translate3d(0," + (-p * amp).toFixed(1) + "px,0)";
      }
    }
    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  }

  /* ---------- Music ---------- */
  var audio = $("bgm");
  var btn = $("music-toggle"), off = $("music-off");
  var wasPlaying = false;
  var rampTimer = null;

  function setUI(playing) {
    music.classList.toggle("is-playing", playing);
    btn.setAttribute("aria-pressed", playing ? "true" : "false");
    btn.setAttribute("aria-label", playing ? "Музыканы тоқтата тұру" : "Музыканы қосу");
    off.hidden = !(playing || audio.currentTime > 0.5);
  }

  function fadeIn() {
    clearInterval(rampTimer);
    try { audio.volume = 0; } catch (e) { return; }
    var v = 0;
    rampTimer = setInterval(function () {
      v += 0.05;
      if (v >= 0.75) { v = 0.75; clearInterval(rampTimer); }
      try { audio.volume = v; } catch (e) { clearInterval(rampTimer); }
    }, 110);
  }

  function play() {
    var p;
    try { p = audio.play(); } catch (e) { setUI(false); return; }
    music.classList.add("touched");
    if (p && typeof p.then === "function") {
      p.then(function () { fadeIn(); setUI(true); }).catch(function () { setUI(false); });
    } else { setUI(true); }
  }

  btn.addEventListener("click", function () {
    music.classList.add("touched");
    if (audio.paused) { play(); } else { audio.pause(); clearInterval(rampTimer); setUI(false); }
  });
  off.addEventListener("click", function () {
    clearInterval(rampTimer);
    audio.pause();
    try { audio.currentTime = 0; } catch (e) {}
    setUI(false);
    off.hidden = true;
  });
  audio.addEventListener("pause", function () { setUI(false); });
  audio.addEventListener("play", function () { setUI(true); });
  audio.addEventListener("error", function () { music.hidden = true; });
  doc.addEventListener("visibilitychange", function () {
    if (doc.hidden) { wasPlaying = !audio.paused; if (wasPlaying) audio.pause(); }
    else if (wasPlaying) { wasPlaying = false; play(); }
  });

  /* ---------- RSVP via WhatsApp ---------- */
  var WA_NUMBER = "77014315152";
  var rName = $("rsvp-name"), rCount = $("rsvp-count"), rYes = $("rsvp-yes"), rNo = $("rsvp-no"), rHint = $("rsvp-hint");
  var HINT_DEFAULT = rHint.textContent;

  function cleanName() { return rName.value.replace(/\s+/g, " ").trim(); }
  function waLink(coming) {
    var text = "Сәлем! Ернар & Ақерке тойына жауабым.\nАты-жөні: " + cleanName() +
      "\nЖауабы: " + (coming ? "Келе аламын" : "Келе алмаймын") +
      (coming ? "\nАдам саны: " + rCount.value : "");
    return "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(text);
  }
  function rsvpUpdate() {
    rYes.setAttribute("href", waLink(true));
    rNo.setAttribute("href", waLink(false));
    if (cleanName()) rHint.textContent = HINT_DEFAULT;
  }
  function guard(e) {
    if (!cleanName()) {
      e.preventDefault();
      rHint.textContent = "Алдымен аты-жөніңізді жазыңыз.";
      rName.focus();
    }
  }
  rName.addEventListener("input", rsvpUpdate);
  rCount.addEventListener("change", rsvpUpdate);
  rYes.addEventListener("click", guard);
  rNo.addEventListener("click", guard);
  $("rsvp-form").addEventListener("submit", function (e) { e.preventDefault(); });
  rsvpUpdate();
})();
