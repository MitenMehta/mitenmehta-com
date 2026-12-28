/* mitenmehta.com shell behaviour — vanilla JS only, no framework, no trackers,
   no external requests. Spec: Amendment 4 clause K/M; Amendment 2 H (no live
   ask-box off /desk/ — the pop-up routes to /desk/); clause N (signed-out
   account honesty). */
(function () {
  "use strict";
  var lastInvoker = null;

  function openDialog(id, invoker) {
    var d = document.getElementById(id);
    if (!d || typeof d.showModal !== "function") return;
    lastInvoker = invoker || document.activeElement;
    if (!d.open) d.showModal();
    var f = d.querySelector("input, button, a");
    if (f) f.focus();
  }
  function closeDialog(d) {
    if (d && d.open) d.close();
    if (lastInvoker && lastInvoker.focus) lastInvoker.focus();
  }
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-open-dialog]");
    if (t) { ev.preventDefault(); openDialog(t.getAttribute("data-open-dialog"), t); return; }
    var c = ev.target.closest("[data-close-dialog]");
    if (c) { closeDialog(c.closest("dialog")); }
  });
  document.addEventListener("keydown", function (ev) {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
      ev.preventDefault();
      openDialog("search-dialog", document.activeElement);
    }
    if (ev.key === "Escape") {
      var open = document.querySelector("dialog[open]");
      if (open) closeDialog(open);
    }
  });

  /* Menu button: the rail's drawer mechanism only (Codex 2 fix, Ishaan,
     design authority, Dec 2 ~19:53 IST). It toggles the rail — it never
     controls the areas nav: the six areas stay visible in the top bar at
     900px (§4.6 bars demoting primary areas into overflow menus). The
     rail is visible by default; the button hides/shows it. */
  var menuBtn = document.getElementById("menu-btn");
  var railNav = document.getElementById("rail");
  if (menuBtn && railNav) {
    menuBtn.addEventListener("click", function () {
      railNav.hidden = !railNav.hidden;
      menuBtn.setAttribute("aria-expanded", railNav.hidden ? "false" : "true");
    });
  }

  /* Search palette: filters the static route index (no network). */
  var searchInput = document.getElementById("search-input");
  var searchList = document.getElementById("search-list");
  if (searchInput && searchList) {
    var items = Array.prototype.slice.call(searchList.querySelectorAll("li"));
    searchInput.addEventListener("input", function () {
      var q = searchInput.value.trim().toLowerCase();
      items.forEach(function (li) {
        var hay = li.textContent.toLowerCase();
        li.hidden = q !== "" && hay.indexOf(q) === -1;
      });
    });
  }

  /* First-visit notice bar + clickwrap acceptance record (M16 LR-0006
     ruling, Chair-confirmed 2026-11-20). The bar is a NOTICE mechanism
     (the site sets no non-essential cookies or trackers); it shows on
     first visit and re-shows when the notice version changes. The choice
     is stored on the visitor's own device (localStorage) as a
     strictly-essential, consent-exempt record — version + choice + time
     — named in the /cookies/ statement. The acceptance record at each
     point of commitment stores version + timestamp + point ONLY, never
     question content or the address typed. */
  var CONSENT_VERSION = "2026-11-26-v1";
  var CONSENT_KEY = "mm-consent";
  var ACCEPT_KEY = "mm-acceptance";
  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function writeJSON(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) { /* storage unavailable: bar re-shows next visit */ }
  }
  var consentBar = document.getElementById("consent-bar");
  if (consentBar) {
    /* No-JS fallback (A2/A5 item 4): the bar is visible by default in the
       markup; script hides it only when a valid stored choice exists. */
    var stored = readJSON(CONSENT_KEY);
    if (stored && stored.version === CONSENT_VERSION) {
      consentBar.hidden = true;
    }
    consentBar.querySelectorAll("[data-consent]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        writeJSON(CONSENT_KEY, {
          version: CONSENT_VERSION,
          choice: btn.getAttribute("data-consent"),
          ts: new Date().toISOString()
        });
        consentBar.hidden = true;
      });
    });
  }
  /* Consent settings (A2/A5 item 6): re-show the notice so the visitor
     can re-take the choice. The re-taken choice overwrites the stored
     record (same shape); no version bump. */
  document.querySelectorAll("[data-consent-settings]").forEach(function (ctl) {
    ctl.addEventListener("click", function () {
      if (consentBar) {
        consentBar.hidden = false;
        consentBar.scrollIntoView();
      }
    });
  });
  /* Acceptance record: any form carrying a clickwrap checkbox records
     version + timestamp + point on submit (native validation guarantees
     the box was checked). The point is the form's id, or its action. */
  document.querySelectorAll("form").forEach(function (form) {
    if (!form.querySelector('input[name="consent"]')) return;
    form.addEventListener("submit", function () {
      var point = form.id || form.getAttribute("action") || window.location.pathname;
      var log = readJSON(ACCEPT_KEY) || [];
      log.push({ version: CONSENT_VERSION, point: point, ts: new Date().toISOString() });
      writeJSON(ACCEPT_KEY, log);
    });
  });


  /* Ask Sophie — focus chips (clause M.1). A chip visibly scopes the
     question by prefixing the question field; the visitor edits freely,
     single-turn behaviour is unchanged, the endpoint is unchanged. */
  var q = document.getElementById("question");
  var scopeNote = document.getElementById("scope-note");
  document.querySelectorAll("[data-focus-chip]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      var topic = chip.getAttribute("data-focus-chip");
      document.querySelectorAll("[data-focus-chip]").forEach(function (c) {
        c.setAttribute("aria-pressed", c === chip ? "true" : "false");
      });
      if (scopeNote) {
        scopeNote.hidden = false;
        scopeNote.textContent = "Scope: " + topic + " — Sophie answers from the public record on this topic.";
      }
      if (q) {
        var prefix = "About " + topic + ": ";
        if (q.value.indexOf(prefix) !== 0) q.value = prefix + q.value;
        q.focus();
      }
    });
  });

  /* Ask Sophie — follow-up chips + reading pane (clause M.2/M.3).
     Built from the answer's own citations only: each citation becomes a
     follow-up chip and a reading-pane link to the spine item on this page.
     No chips render when the answer carries no citations. */
  window.__sophieAnswer = function (citations) {
    var wrap = document.getElementById("followup-chips");
    var pane = document.getElementById("reading-pane-list");
    if (!citations || !citations.length) return;
    if (wrap) {
      wrap.hidden = false;
      wrap.innerHTML = "";
      citations.slice(0, 3).forEach(function (c) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.textContent = "Follow up: " + c;
        b.addEventListener("click", function () {
          if (q) { q.value = "Tell me more about " + c; q.focus(); }
        });
        wrap.appendChild(b);
      });
    }
    if (pane) {
      pane.innerHTML = "";
      citations.forEach(function (c) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        var id = c.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        a.href = "#sp-" + id.replace(/^sp-/, "");
        a.textContent = c;
        li.appendChild(a);
        pane.appendChild(li);
      });
    }
  };
})();

/* FIX-4 drawer ask-box (M10, 26 Dec 2026): same /api/ask as the Desk,
   single-turn, cite-or-refuse. Honest-busy on 429: gated copy, retry
   time only if the worker returns it, never decorative. */
(function () {
  var form = document.getElementById("drawer-ask-form");
  if (!form) return;
  var box = document.getElementById("drawer-answer");
  var status = document.getElementById("drawer-status");
  var text = document.getElementById("drawer-answer-text");
  var cites = document.getElementById("drawer-citations");
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var q = document.getElementById("drawer-question").value.trim();
    if (!q) return;
    box.hidden = false;
    status.textContent = "Asking the record…";
    text.textContent = ""; cites.textContent = "";
    text.removeAttribute("data-ai-generated");
    fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q })
    }).then(function (r) {
      return r.json().then(function (b) { return { status: r.status, ok: r.ok, body: b }; });
    }).then(function (res) {
      if (res.status === 429) {
        var msg = "Sophie has reached today's answering limit.";
        if (res.body && res.body.retry_after) {
          msg += " She answers again from " + res.body.retry_after + ".";
        }
        status.textContent = msg;
        return;
      }
      if (!res.ok || (res.body && res.body.error)) {
        status.textContent = (res.body && res.body.error) ||
          "The Desk could not reach the record — try again in a moment";
        return;
      }
      status.textContent = "";
      text.textContent = res.body.answer || "";
      text.setAttribute("data-ai-generated", "true");
      if (res.body.citations && res.body.citations.length) {
        cites.textContent = "Sources: " + res.body.citations.join(" · ");
      }
    }).catch(function () {
      status.textContent = "The Desk could not reach the record — try again in a moment";
    });
  });
})();
