/* Doomsday Ready: app logic. No dependencies, no network calls, no tracking. */
(function () {
  "use strict";
  var DR = window.DR;
  if (!DR) return;

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  // Safe element builder: text is always set with textContent, never as HTML.
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return el;
  }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  function hours(mins) {
    if (!mins) return "";
    var hrs = Math.round(mins / 30) / 2;
    return hrs < 1 ? Math.round(mins) + " min" : "about " + String(hrs).replace(".5", "½") + " h";
  }
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function daysUntil(iso) {
    var p = iso.split("-").map(Number);
    var target = new Date(p[0], p[1] - 1, p[2]);
    var now = new Date(); now.setHours(0, 0, 0, 0);
    return Math.round((target - now) / 86400000);
  }
  function fmtDate(iso) {
    var p = iso.split("-").map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }

  /* ---------- state ---------- */
  var KEY = "doomsday-ready:v1";
  var saved = store.get(KEY, {});
  var state = {
    path: saved.path || "must",
    order: saved.order || "release",
    kinds: saved.kinds || { film: true, series: true, bonus: true },
    watched: saved.watched || {},
    spoilers: !!saved.spoilers,
    hideWatched: !!saved.hideWatched,
    query: "",
    world: "all",
    castOnly: false
  };
  function save() {
    store.set(KEY, { path: state.path, order: state.order, kinds: state.kinds, watched: state.watched, spoilers: state.spoilers, hideWatched: state.hideWatched });
  }
  var byId = {};
  DR.titles.forEach(function (t) { byId[t.id] = t; });

  /* ---------- hero ---------- */
  function renderReleases() {
    var ul = $("#releaseList");
    ul.textContent = "";
    var today = todayISO();
    DR.film.releases.forEach(function (r) {
      var out = today >= r.date;
      var d = daysUntil(r.date);
      var when = out ? "out now" : d === 1 ? "tomorrow" : "in " + d + " days";
      ul.appendChild(h("li", { class: out ? "live" : "" }, [
        h("b", { text: r.where }), " · " + fmtDate(r.date) + " · " + when
      ]));
    });
    $("#nextFilm").textContent = "Secret Wars, " + new Date(DR.film.next.date + "T00:00:00").getFullYear();
    $("#nextFilm").title = DR.film.next.title + ": " + fmtDate(DR.film.next.date);
  }

  function renderProgress() {
    var must = DR.titles.filter(function (t) { return t.tier === "must"; });
    var done = must.filter(function (t) { return state.watched[t.id]; }).length;
    var pct = Math.round(done / must.length * 100);
    var C = 326.73;
    $("#ringFg").style.strokeDashoffset = String(C - C * pct / 100);
    $("#ringPct").textContent = pct + "%";
    $("#ring").setAttribute("aria-label", "Must-watch progress: " + done + " of " + must.length);
    var express = DR.titles.filter(function (t) { return t.express; });
    var expDone = express.every(function (t) { return state.watched[t.id]; });
    var line;
    if (pct === 100) line = "You are Doomsday ready. Enjoy the film.";
    else if (expDone) line = "Express path done. " + (must.length - done) + " must-watch titles to go.";
    else if (done > 0) line = done + " of " + must.length + " must-watch titles done. Keep going.";
    else line = "Tick titles as you watch them. Progress stays on this device.";
    $("#readyLine").textContent = line;
  }

  /* ---------- brief ---------- */
  function renderBrief() {
    var ol = $("#briefList");
    DR.brief.forEach(function (b) { ol.appendChild(h("li", null, [h("h3", { text: b.h }), h("p", { text: b.p })])); });
    $("#synopsis").textContent = "Official word so far: " + DR.film.synopsis + " Directed by " + DR.film.directors + ".";
  }

  /* ---------- watch plan ---------- */
  function currentPath() { return DR.paths.filter(function (p) { return p.id === state.path; })[0] || DR.paths[1]; }

  function renderPaths() {
    var wrap = $("#paths");
    wrap.textContent = "";
    DR.paths.forEach(function (p) {
      var list = DR.titles.filter(p.test);
      var mins = list.reduce(function (a, t) { return a + (t.mins || 0); }, 0);
      var btn = h("button", {
        type: "button", class: "path", role: "radio", "aria-checked": String(p.id === state.path),
        onclick: function () { state.path = p.id; save(); renderPaths(); renderTitles(); }
      }, [
        h("b", { text: p.label }),
        h("span", { text: p.sub }),
        h("span", { class: "meta", text: list.length + " titles · " + hours(mins) })
      ]);
      wrap.appendChild(btn);
    });
  }

  function visibleTitles() {
    var p = currentPath();
    var q = state.query.trim().toLowerCase();
    var list = DR.titles.filter(function (t) {
      if (!p.test(t)) return false;
      if (!state.kinds[t.kind]) return false;
      if (state.hideWatched && state.watched[t.id]) return false;
      if (q) {
        var hay = (t.title + " " + t.hook + " " + t.why + " " + t.date.slice(0, 4)).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      return state.order === "story" ? a.story - b.story : (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    });
    return list;
  }

  var TIER_LABEL = { must: "Must-watch", helpful: "Helpful", optional: "Optional" };

  function renderTitles() {
    var ol = $("#titles");
    ol.textContent = "";
    var list = visibleTitles();
    list.forEach(function (t, i) {
      var watched = !!state.watched[t.id];
      var cb = h("input", { type: "checkbox", "aria-label": "Watched " + t.title });
      cb.checked = watched;
      cb.addEventListener("change", function () {
        if (cb.checked) state.watched[t.id] = 1; else delete state.watched[t.id];
        save();
        li.classList.toggle("watched", cb.checked);
        renderSummary(); renderProgress(); renderThreads();
        if (state.hideWatched && cb.checked) setTimeout(renderTitles, 350);
      });
      var recap = h("details", { class: "recap" }, [
        h("summary", { text: "Recap (spoilers for this title)" }),
        h("p", { text: t.recap })
      ]);
      if (state.spoilers) recap.open = true;
      var tags = [h("span", { class: "tag " + t.tier, text: TIER_LABEL[t.tier] })];
      if (t.express) tags.push(h("span", { class: "tag must", text: "Express" }));
      tags.push(h("span", { class: "tag" + (t.kind === "bonus" ? " bonus" : ""), text: t.kind === "bonus" ? "Older X-Men film" : t.kind }));
      tags.push(h("span", { class: "tag", text: t.date.slice(0, 4) }));
      if (t.mins) tags.push(h("span", { class: "tag", text: hours(t.mins) }));
      var li = h("li", { class: "title" + (watched ? " watched" : ""), id: "t-" + t.id }, [
        h("label", { class: "tick" }, [cb, h("span")]),
        h("div", null, [
          h("div", { class: "title-top" }, [h("span", { class: "num", text: String(i + 1).padStart(2, "0") }), h("h3", { text: t.title })]),
          h("div", { class: "tags" }, tags),
          h("p", { class: "hook", text: t.hook }),
          h("p", { class: "why" }, [h("b", { text: "For Doomsday: " }), t.why]),
          recap
        ])
      ]);
      ol.appendChild(li);
    });
    $("#emptyTitles").classList.toggle("hidden", list.length > 0);
    renderSummary();
  }

  function renderSummary() {
    var p = currentPath();
    var list = DR.titles.filter(function (t) { return p.test(t) && state.kinds[t.kind]; });
    var done = list.filter(function (t) { return state.watched[t.id]; });
    var left = list.filter(function (t) { return !state.watched[t.id]; });
    var leftMins = left.reduce(function (a, t) { return a + (t.mins || 0); }, 0);
    var unknown = left.filter(function (t) { return !t.mins; }).length;
    var pct = list.length ? Math.round(done.length / list.length * 100) : 0;
    var s = $("#summary");
    s.textContent = "";
    s.appendChild(h("span", null, [h("b", { text: p.label }), " · " + done.length + " of " + list.length + " watched"]));
    var bar = h("div", { class: "bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct), "aria-label": "Path progress" }, [h("i")]);
    bar.firstChild.style.width = pct + "%";
    s.appendChild(bar);
    s.appendChild(h("span", { text: left.length ? (leftMins ? hours(leftMins) + " left" : "") + (unknown ? (leftMins ? " plus " : "") + unknown + " without a runtime" : "") : "Path complete" }));
  }

  function bindWatchControls() {
    $all(".seg-btn").forEach(function (b) {
      b.classList.toggle("is-on", b.dataset.order === state.order);
      b.setAttribute("aria-pressed", String(b.dataset.order === state.order));
      b.addEventListener("click", function () {
        state.order = b.dataset.order; save();
        $all(".seg-btn").forEach(function (x) { x.classList.toggle("is-on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
        renderTitles();
      });
    });
    $all("[data-kind]").forEach(function (b) {
      var k = b.dataset.kind;
      b.classList.toggle("is-on", !!state.kinds[k]);
      b.setAttribute("aria-pressed", String(!!state.kinds[k]));
      b.addEventListener("click", function () {
        state.kinds[k] = !state.kinds[k]; save();
        b.classList.toggle("is-on", state.kinds[k]);
        b.setAttribute("aria-pressed", String(state.kinds[k]));
        renderTitles();
      });
    });
    var search = $("#search");
    search.addEventListener("input", function () { state.query = search.value; renderTitles(); });
    var hw = $("#hideWatched");
    hw.checked = state.hideWatched;
    hw.addEventListener("change", function () { state.hideWatched = hw.checked; save(); renderTitles(); });

    $("#shareProgress").addEventListener("click", function () {
      var must = DR.titles.filter(function (t) { return t.tier === "must"; });
      var done = must.filter(function (t) { return state.watched[t.id]; }).length;
      var url = location.origin + location.pathname;
      var text = done === must.length
        ? "I'm Doomsday ready: all " + must.length + " must-watch titles done. Get ready too:"
        : "I'm " + done + "/" + must.length + " through the must-watch list before Avengers: Doomsday. Catch up here:";
      if (navigator.share) {
        navigator.share({ title: "Doomsday Ready", text: text, url: url }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(text + " " + url).then(function () { toast("Copied to clipboard"); }, function () { toast(url); });
      } else { toast(url); }
    });
    $("#printList").addEventListener("click", function () { window.print(); });
    $("#resetProgress").addEventListener("click", function () {
      if (!Object.keys(state.watched).length) { toast("Nothing to reset yet"); return; }
      if (window.confirm("Clear all watched ticks on this device?")) {
        state.watched = {}; save(); renderTitles(); renderProgress(); renderThreads(); toast("Progress cleared");
      }
    });
  }

  function jumpToTitle(id) {
    var el = document.getElementById("t-" + id);
    if (!el) {
      state.path = "all"; state.query = ""; state.hideWatched = false;
      state.kinds = { film: true, series: true, bonus: true };
      $("#search").value = ""; $("#hideWatched").checked = false;
      $all("[data-kind]").forEach(function (b) { b.classList.add("is-on"); b.setAttribute("aria-pressed", "true"); });
      save(); renderPaths(); renderTitles();
      el = document.getElementById("t-" + id);
    }
    if (!el) return;
    el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    el.classList.add("flash");
    setTimeout(function () { el.classList.remove("flash"); }, 1800);
    var cb = el.querySelector("input"); if (cb) cb.focus({ preventScroll: true });
  }

  /* ---------- people ---------- */
  function renderWorldChips() {
    var wrap = $("#worldChips");
    var opts = [["all", "All"]].concat(Object.keys(DR.worlds).map(function (k) { return [k, DR.worlds[k]]; }));
    opts.forEach(function (o) {
      var b = h("button", { type: "button", class: "chip" + (state.world === o[0] ? " is-on" : ""), "aria-pressed": String(state.world === o[0]), text: o[1] });
      b.addEventListener("click", function () {
        state.world = o[0];
        $all(".chip", wrap).forEach(function (x) { x.classList.toggle("is-on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
        renderPeople();
      });
      wrap.appendChild(b);
    });
    var co = $("#castOnly");
    co.addEventListener("change", function () { state.castOnly = co.checked; renderPeople(); });
  }

  function renderPeople() {
    var wrap = $("#people");
    wrap.textContent = "";
    DR.people.filter(function (p) {
      return (state.world === "all" || p.world === state.world) && (!state.castOnly || p.cast);
    }).forEach(function (p) {
      var spoil = h("button", { type: "button", class: "spoil", "aria-label": "Reveal status for " + p.name }, [
        h("span", { class: "lbl", text: "Status · " + p.status }),
        h("span", { class: "txt", text: p.where })
      ]);
      // The short status word is a spoiler too, so hide it until revealed.
      var lbl = spoil.firstChild;
      function syncLabel() {
        var shown = state.spoilers || spoil.classList.contains("revealed");
        lbl.textContent = shown ? "Status · " + p.status : "Status · tap to reveal";
        spoil.setAttribute("aria-label", shown ? "Status: " + p.status + ". " + p.where : "Reveal status for " + p.name);
      }
      spoil.addEventListener("click", function () { spoil.classList.add("revealed"); syncLabel(); });
      syncLabel();
      var tags = [h("span", { class: "tag", text: DR.worlds[p.world] }), h("span", { class: "tag", text: p.team })];
      if (p.cast) tags.push(h("span", { class: "tag must", text: "Announced cast" }));
      wrap.appendChild(h("article", { class: "person" }, [
        h("div", { class: "person-top" }, [
          h("div", { class: "avatar w" + p.world + (p.cast ? " cast" : ""), "aria-hidden": "true", text: p.mark }),
          h("div", null, [h("h3", { text: p.name }), p.alias ? h("div", { class: "alias", text: p.alias }) : null])
        ]),
        h("div", { class: "row" }, tags),
        h("p", { text: p.who }),
        spoil
      ]));
    });
  }

  /* ---------- threads ---------- */
  function renderThreads() {
    var wrap = $("#threadList");
    wrap.textContent = "";
    DR.threads.forEach(function (t) {
      var src = h("div", { class: "src" }, [h("span", { class: "sr", text: "Set up in:" })].concat(t.src.map(function (id) {
        var ti = byId[id];
        var a = h("a", { href: "#t-" + id, class: state.watched[id] ? "done" : "", text: ti.title });
        a.addEventListener("click", function (e) { e.preventDefault(); jumpToTitle(id); });
        return a;
      })));
      var detail = h("details", { class: "recap" }, [h("summary", { text: "What happened (spoilers)" }), h("p", { text: t.detail })]);
      if (state.spoilers) detail.open = true;
      wrap.appendChild(h("article", { class: "thread" }, [h("h3", { text: t.title }), h("p", { text: t.hook }), detail, src]));
    });
  }

  /* ---------- quiz ---------- */
  function renderQuiz() {
    var form = $("#quizForm");
    form.textContent = "";
    DR.quiz.forEach(function (q, qi) {
      var opts = h("div", { class: "opts" }, q.o.map(function (o, oi) {
        return h("label", { class: "opt" }, [h("input", { type: "radio", name: "q" + qi, value: String(oi) }), h("span", { text: o })]);
      }));
      form.appendChild(h("fieldset", { class: "q", id: "q" + qi }, [h("legend", { text: (qi + 1) + ". " + q.q }), opts]));
    });
    form.appendChild(h("div", { class: "quiz-actions" }, [
      h("button", { type: "submit", class: "btn primary", text: "Check my answers" }),
      h("button", { type: "button", class: "btn ghost", text: "Start over", onclick: function () { renderQuiz(); $("#quizResult").classList.add("hidden"); } })
    ]));
  }
  function bindQuiz() {
    $("#quizForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var score = 0;
      DR.quiz.forEach(function (q, qi) {
        var fs = $("#q" + qi);
        var picked = fs.querySelector("input:checked");
        fs.classList.remove("right", "wrong");
        var old = fs.querySelector(".explain"); if (old) old.remove();
        var ok = picked && Number(picked.value) === q.a;
        if (ok) score++;
        fs.classList.add(ok ? "right" : "wrong");
        fs.appendChild(h("p", { class: "explain", text: (ok ? "Right. " : picked ? "Not quite. " : "Skipped. ") + q.e }));
      });
      var n = DR.quiz.length;
      var verdict = score === n ? "Fully Doomsday ready." : score >= n - 2 ? "Nearly there. Skim the threads section and you are set." : "Read the 5-minute brief and the threads, then try again.";
      var r = $("#quizResult");
      r.textContent = "";
      r.appendChild(h("h3", { text: score + " out of " + n }));
      r.appendChild(h("p", { text: verdict }));
      r.classList.remove("hidden");
      r.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  /* ---------- glossary ---------- */
  function renderGlossary() {
    var dl = $("#glossaryList");
    DR.glossary.forEach(function (g) { dl.appendChild(h("div", null, [h("dt", { text: g[0] }), h("dd", { text: g[1] })])); });
  }

  /* ---------- spoilers ---------- */
  function applySpoilers() {
    document.body.setAttribute("data-spoilers", state.spoilers ? "on" : "off");
    $("#spoilerState").textContent = state.spoilers ? "on" : "off";
    $("#spoilerToggle").checked = state.spoilers;
    $all("details.recap").forEach(function (d) { d.open = state.spoilers; });
    renderPeople();
  }
  function bindSpoilers() {
    $("#spoilerToggle").addEventListener("change", function (e) {
      state.spoilers = e.target.checked; save(); applySpoilers();
      toast(state.spoilers ? "Spoilers for released films are on" : "Spoilers hidden");
    });
  }

  /* ---------- nav highlight ---------- */
  function bindNav() {
    if (!("IntersectionObserver" in window)) return;
    var links = {};
    $all(".nav a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && links[en.target.id]) {
          Object.keys(links).forEach(function (k) { links[k].classList.toggle("is-active", k === en.target.id); });
        }
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    $all("main section[id]").forEach(function (s) { io.observe(s); });
  }

  /* ---------- boot ---------- */
  renderReleases();
  renderBrief();
  renderPaths();
  bindWatchControls();
  renderTitles();
  renderProgress();
  renderWorldChips();
  renderThreads();
  renderQuiz();
  bindQuiz();
  renderGlossary();
  bindSpoilers();
  applySpoilers();
  bindNav();
})();
