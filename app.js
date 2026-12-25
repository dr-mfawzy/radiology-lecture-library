(function () {
  "use strict";

  var by = function (id) { return document.getElementById(id); };
  var catalog = JSON.parse(by("catalog-data").textContent);
  var records = Array.isArray(catalog.records) ? catalog.records : [];
  var videos = (JSON.parse(by("video-data").textContent).items) || [];
  var channel = JSON.parse(by("channel-data").textContent);
  var channelItems = Array.isArray(channel.items) ? channel.items : [];
  var benha = JSON.parse(by("benha-data").textContent);
  var benhaPlaylists = Array.isArray(benha.playlists) ? benha.playlists : [];
  var course = JSON.parse(by("course-data").textContent);
  var courseSessions = Array.isArray(course.sessions) ? course.sessions : [];

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var BRAND = {
    "Telegram":     { color: "#229ed9", tint: "rgba(34,158,217,.10)" },
    "YouTube":      { color: "#e51937", tint: "rgba(229,25,55,.09)" },
    "MEGA":         { color: "#d9272e", tint: "rgba(217,39,46,.09)" },
    "Google Drive": { color: "#1a9e5c", tint: "rgba(26,158,92,.10)" },
    "Open link":    { color: "#17618a", tint: "rgba(23,97,138,.10)" }
  };

  var ICONS = {
    "Telegram": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.8 4.2 18.7 19c-.2 1-.9 1.3-1.7.8l-4.6-3.4-2.2 2.1c-.25.25-.46.46-.94.46l.34-4.7 8.5-7.7c.37-.33-.08-.51-.57-.18L6.1 13.1l-4.5-1.4c-1-.3-1-1 .2-1.45l17.6-6.8c.8-.3 1.5.2 1.4 1.15Z"/></svg>',
    "YouTube": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2.6" y="5.6" width="18.8" height="12.8" rx="4"/><path d="m10.2 9.3 4.9 2.7-4.9 2.7V9.3Z" fill="currentColor" stroke="none"/></svg>',
    "MEGA": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.4 18.4h9.1a4 4 0 0 0 .6-7.9 6 6 0 0 0-11.5-.6 3.9 3.9 0 0 0 1.8 8.5Z"/></svg>',
    "Google Drive": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M9.2 3.5h5.6L21 14l-2.8 5H5.8L3 14 9.2 3.5Z"/></svg>',
    "Open link": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="m20 4-9 9"/><path d="M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5"/></svg>',
    "Share": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg>'
  };

  function provider(raw) {
    try {
      var u = new URL(raw);
      if (u.protocol !== "https:") return "";
      var h = u.hostname.toLowerCase();
      if (h === "notion.site" || h === "notion.so" || h.endsWith(".notion.site") || h.endsWith(".notion.so") ||
          h === "canva.com" || h.endsWith(".canva.com") ||
          h === "mohp-hcms.ekb.eg" || h.endsWith(".mohp-hcms.ekb.eg")) return "";
      if (h === "t.me") return "Telegram";
      if (h === "mega.nz") return "MEGA";
      if (h === "youtu.be" || h === "youtube.com" || h.endsWith(".youtube.com")) return "YouTube";
      if (h === "drive.google.com" || h === "docs.google.com") return "Google Drive";
      return "Open link";
    } catch (e) {
      return "";
    }
  }

  function linksOf(record) {
    var list = (record && record.sourceLinks && record.sourceLinks.resources) || [];
    return list.filter(function (item) { return item && provider(item.url); });
  }

  function toUTC(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    var t = Date.parse(s);
    if (isNaN(t)) return null;
    var d = new Date(t);
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  }

  function fmtDate(raw) {
    var d = toUTC(raw);
    return d ? d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear() : "";
  }

  function newestFirst(a, b) {
    var da = toUTC(a.date), db = toUTC(b.date);
    var ta = da ? da.getTime() : null, tb = db ? db.getTime() : null;
    if (ta === null && tb === null) return 0;
    if (ta === null) return 1;
    if (tb === null) return -1;
    return tb - ta;
  }

  // Honorific-free search folding: drops Dr./Prof./Professor/Pro titles, merges
  // common spelling variants of lecturer names, and collapses punctuation and
  // whitespace so "ayda yousef", "Dr. Ayda Yousef" and "ayda youssef" all match.
  function foldSearch(value) {
    var s = String(value == null ? "" : value).toLowerCase();
    s = s.replace(/[\u2018\u2019\u02bc'`]/g, "");
    s = s.replace(/(^|[^a-z0-9])(?:professor|prof|pro|dr)(?![a-z0-9])\.?/g, "$1 ");
    s = s.replace(/[^a-z0-9\u0600-\u06ff]+/g, " ");
    s = s.replace(/\s+/g, " ").trim();
    s = s
      .replace(/\byoussef\b|\byousif\b|\byousuf\b/g, "yousef")
      .replace(/\bel\s+(sheikh|tomy|diasty|mozy|kiki|shafay|nekiedy|ahwal|gendy|sayed|morsy|hameed|baz)\b/g, "el$1")
      .replace(/\bel\s*gh[ae]r[ei]b\b/g, "elghareb")
      .replace(/\bal\s+tohamy\b/g, "altohamy")
      .replace(/\babo\s*el\s*ghar\b/g, "aboelghar")
      .replace(/\babd\s*el\s*hameed\b|\babd\s*el?hameed\b/g, "abdelhameed")
      .replace(/\babd\s*el\s*aziz\b|\babd\s*el?aziz\b/g, "abdelaziz")
      .replace(/\babd\s*el\s*khalek\b|\babd\s*el?khalek\b/g, "abdelkhalek")
      .replace(/\babd\s*el\s*fattah\b|\babd(?:u?l)?\s*fattah\b/g, "abdulfattah")
      .replace(/\babd\s*el\s*ghany\b|\babd\s*el?ghany\b/g, "abdulghany")
      .replace(/\babd\s*el\s*mohsen\b|\babd\s*el?mohsen\b/g, "abdelmohsen")
      .replace(/\babdallah\b|\babdalla\b|\babdollah\b/g, "abdullah")
      .replace(/\bferaji\b/g, "faraji")
      .replace(/\bjoana\b/g, "joanna")
      .replace(/\bshalby\b/g, "shalaby")
      .replace(/\byosriah\b|\byousriah\b|\byousria\b|\byosria\b/g, "youssriah")
      .replace(/\bsabry\b/g, "sabri")
      .replace(/\bhisham\b/g, "hesham")
      .replace(/\baida\b/g, "ayda");
    return s;
  }

  function matchText(haystack, q) {
    var raw = String(q == null ? "" : q).trim().toLowerCase();
    if (!raw) return true;
    var hay = String(haystack == null ? "" : haystack);
    if (hay.toLowerCase().indexOf(raw) !== -1) return true;
    var foldedQ = foldSearch(raw);
    if (!foldedQ) return false;
    return foldSearch(hay).indexOf(foldedQ) !== -1;
  }

  /* ---------- Shared filter / sort helpers ---------- */

  var SPEC_ALIASES = { "interventional radiology": "Interventional" };

  function canonicalSpec(value) {
    var trimmed = String(value == null ? "" : value).trim();
    if (!trimmed) return "";
    return SPEC_ALIASES[trimmed.toLowerCase()] || trimmed;
  }

  function splitPipe(value) {
    return String(value == null ? "" : value)
      .split(" | ")
      .map(function (part) { return part.trim(); })
      .filter(Boolean);
  }

  function splitSpecs(value) {
    return Array.from(new Set(splitPipe(value).map(canonicalSpec).filter(Boolean)));
  }

  function addUnique(target, values) {
    (values || []).forEach(function (value) {
      if (value && target.indexOf(value) === -1) target.push(value);
    });
    return target;
  }

  function uniqueSorted(values) {
    return Array.from(new Set((values || []).filter(Boolean)))
      .sort(function (a, b) { return String(a).localeCompare(String(b)); });
  }

  function yearOf(value) {
    var d = toUTC(value);
    return d ? d.getUTCFullYear() : null;
  }

  function yearsOf(values) {
    return Array.from(new Set((values || []).map(yearOf).filter(Boolean)))
      .sort(function (a, b) { return b - a; });
  }

  function firstSpeaker(list) {
    return (list && list.length) ? String(list[0]) : "";
  }

  function compareDates(a, b, ascending) {
    var da = toUTC(a), db = toUTC(b);
    var ta = da ? da.getTime() : null, tb = db ? db.getTime() : null;
    if (ta === null && tb === null) return 0;
    if (ta === null) return 1;
    if (tb === null) return -1;
    return ascending ? ta - tb : tb - ta;
  }

  // Sort a list of rows with one of the four shared sort modes. `opts` supplies
  // accessors plus a deterministic fallback comparator for ties and the default
  // mode. Missing dates and speakers always sort last.
  function sortRows(rows, mode, opts) {
    var copy = rows.slice();
    var tie = opts.tie || function () { return 0; };
    if (mode === "title") {
      return copy.sort(function (a, b) {
        return String(opts.title(a) || "").localeCompare(String(opts.title(b) || "")) || tie(a, b);
      });
    }
    if (mode === "speaker") {
      return copy.sort(function (a, b) {
        var sa = firstSpeaker(opts.speakers(a));
        var sb = firstSpeaker(opts.speakers(b));
        if (!sa && !sb) return tie(a, b);
        if (!sa) return 1;
        if (!sb) return -1;
        return sa.localeCompare(sb) || tie(a, b);
      });
    }
    if (mode === "date-desc" || mode === "date-asc") {
      return copy.sort(function (a, b) {
        return compareDates(opts.date(a), opts.date(b), mode === "date-asc") || tie(a, b);
      });
    }
    return copy.sort(opts.defaultCmp || tie);
  }

  function text(tag, className, value) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (value != null) el.textContent = value;
    return el;
  }

  function emptyState(title, hint) {
    var box = text("div", "empty");
    box.appendChild(text("b", null, title));
    box.appendChild(text("span", null, hint));
    return box;
  }

  var toastEl = null;
  var toastTimer = null;

  function showToast(message) {
    if (!toastEl) {
      toastEl = text("div", "toast");
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-visible");
    }, 2400);
  }

  function legacyCopy(value) {
    var area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.className = "copy-fallback";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function copyText(value) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(value).then(
        function () { return true; },
        function () { return legacyCopy(value); }
      );
    }
    return Promise.resolve(legacyCopy(value));
  }

  function siteShareUrl() {
    return location.origin + location.pathname + "#catalog";
  }

  function shareLecture(url, title) {
    var payload = title + "\n" + url;
    if (navigator.share) {
      navigator.share({ title: title, text: title, url: url }).then(
        function () { showToast("Shared"); },
        function (err) {
          if (err && err.name === "AbortError") return;
          copyText(payload).then(function (ok) {
            showToast(ok ? "Link copied to clipboard" : "Could not copy the link");
          });
        }
      );
      return;
    }
    copyText(payload).then(function (ok) {
      showToast(ok ? "Link copied to clipboard" : "Could not copy the link");
    });
  }

  function shareButton(url, title) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "share-btn";
    btn.title = "Share this lecture";
    btn.setAttribute("aria-label", "Share " + title);
    btn.insertAdjacentHTML("beforeend", ICONS.Share);
    btn.appendChild(text("span", "share-label", "Share"));
    btn.addEventListener("click", function () { shareLecture(url, title); });
    return btn;
  }

  function chip(item, totals, seen) {
    var name = provider(item.url) || "Open link";
    var brand = BRAND[name] || BRAND["Open link"];
    var isPrivate = /^https:\/\/t\.me\/c\//i.test(item.url);
    var a = document.createElement("a");
    a.className = "chip";
    a.href = item.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.setProperty("--brand", brand.color);
    a.style.setProperty("--tint", brand.tint);
    a.insertAdjacentHTML("afterbegin", ICONS[name] || ICONS["Open link"]);
    a.appendChild(text("span", "chip-name", name));

    var part = String(item.label || "").match(/part\s*[12]/i);
    var suffix = "";
    if (part) {
      suffix = part[0].replace(/part\s*/i, "P");
      a.appendChild(document.createTextNode(" "));
      a.appendChild(text("span", "chip-part", suffix));
    } else if (totals && totals[name] > 1) {
      seen[name] = (seen[name] || 0) + 1;
      suffix = String(seen[name]);
      a.appendChild(document.createTextNode(" "));
      a.appendChild(text("span", "chip-part", suffix));
    }

    a.title = isPrivate ? "Private Telegram post \u2014 group membership required." : "Open this " + name + " link in a new tab.";
    if (isPrivate) a.appendChild(text("span", "sr-only", " \u2014 private Telegram post, group membership required"));
    return a;
  }

  var linked = records.filter(function (r) { return linksOf(r).length; });
  var displayRecords = records; // show all records incl. those without a direct link
  var linkCount = 0;
  var platforms = new Set();
  linked.forEach(function (r) {
    linksOf(r).forEach(function (item) {
      linkCount += 1;
      platforms.add(provider(item.url));
    });
  });

  function addOptions(select, values) {
    values.forEach(function (value) {
      var option = document.createElement("option");
      option.value = String(value);
      option.textContent = String(value);
      select.appendChild(option);
    });
  }

  var years = Array.from(new Set(displayRecords.map(function (r) {
    var d = toUTC(r.date);
    return d ? d.getUTCFullYear() : null;
  }).filter(Boolean))).sort(function (a, b) { return b - a; });
  addOptions(by("year"), years);

  var specialties = Array.from(new Set(displayRecords.reduce(function (all, r) {
    return all.concat(String(r.subspecialty || "").split(" | ").map(function (s) { return s.trim(); }).filter(Boolean));
  }, []))).sort(function (a, b) { return a.localeCompare(b); });
  addOptions(by("specialty"), specialties);

  var lecturers = Array.from(new Set(displayRecords.reduce(function (all, r) {
    return all.concat(String(r.speaker || "").split(" | ").map(function (s) { return s.trim(); }).filter(Boolean));
  }, []))).sort(function (a, b) { return a.localeCompare(b); });
  addOptions(by("speaker"), lecturers);

  function lectureRow(record) {
    var row = document.createElement("article");
    row.className = "lecture-row";
    row.setAttribute("role", "listitem");

    var d = toUTC(record.date);
    var date = document.createElement(d ? "time" : "div");
    date.className = "row-date" + (d ? "" : " is-empty");
    if (d) date.dateTime = d.toISOString().slice(0, 10);
    date.appendChild(text("b", null, d ? String(d.getUTCDate()).padStart(2, "0") : "\u2014"));
    date.appendChild(text("span", null, d ? MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear() : "No date"));

    var main = text("div", "row-main");
    main.appendChild(text("h3", "row-title", record.title || "Untitled lecture"));

    var meta = text("p", "row-meta");
    meta.appendChild(text("span", "row-speaker", record.speaker || "Lecturer not recorded"));
    if (record.duration) {
      var dur = text("span", "meta-item");
      dur.appendChild(text("span", "dot"));
      dur.appendChild(text("span", "pill pill-duration", "\u23f1 " + record.duration + (record.duration2 ? " + " + record.duration2 : "")));
      meta.appendChild(dur);
    }
    String(record.subspecialty || "").split(" | ").map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (sub) {
      var item = text("span", "meta-item");
      item.appendChild(text("span", "dot"));
      item.appendChild(text("span", "pill", sub));
      meta.appendChild(item);
    });
    main.appendChild(meta);

    if (record.importantNote) {
      var note = text("p", "lecture-note");
      note.setAttribute("role", "note");
      note.appendChild(text("strong", "lecture-note-label", "Very important: "));
      note.appendChild(document.createTextNode(String(record.importantNote)));
      main.appendChild(note);
    }

    var links = text("div", "row-links");
    var valid = linksOf(record);
    if (!valid.length) {
      links.appendChild(text("span", "row-links-empty", "No direct link"));
    } else {
      var totals = {};
      valid.forEach(function (item) {
        var p = provider(item.url);
        totals[p] = (totals[p] || 0) + 1;
      });
      var seen = {};
      valid.forEach(function (item) { links.appendChild(chip(item, totals, seen)); });
    }
    links.appendChild(shareButton(siteShareUrl(), [record.title, record.speaker].filter(Boolean).join(" \u2014 ")));

    row.appendChild(date);
    row.appendChild(main);
    row.appendChild(links);
    return row;
  }

  function renderCatalog() {
    var q = by("q").value.trim().toLowerCase();
    var year = by("year").value;
    var spec = by("specialty").value;
    var speaker = by("speaker").value;
    var mode = by("sort").value;

    var rows = displayRecords.filter(function (r) {
      if (q) {
        var hay = [r.title, r.speaker, r.subspecialty, r.importantNote].join(" ");
        if (!matchText(hay, q)) return false;
      }
      if (year) {
        var d = toUTC(r.date);
        if (!d || String(d.getUTCFullYear()) !== year) return false;
      }
      if (spec) {
        var subs = String(r.subspecialty || "").split(" | ").map(function (s) { return s.trim(); });
        if (subs.indexOf(spec) === -1) return false;
      }
      if (speaker) {
        var names = String(r.speaker || "").split(" | ").map(function (s) { return s.trim(); });
        if (names.indexOf(speaker) === -1) return false;
      }
      return true;
    }).sort(function (a, b) {
      if (mode === "title") return String(a.title || "").localeCompare(String(b.title || ""));
      if (mode === "speaker") {
        var sa = firstSpeaker(splitPipe(a.speaker));
        var sb = firstSpeaker(splitPipe(b.speaker));
        if (!sa && !sb) return String(a.title || "").localeCompare(String(b.title || ""));
        if (!sa) return 1;
        if (!sb) return -1;
        return sa.localeCompare(sb) || String(a.title || "").localeCompare(String(b.title || ""));
      }
      var da = toUTC(a.date), db = toUTC(b.date);
      var ta = da ? da.getTime() : null, tb = db ? db.getTime() : null;
      if (ta === null && tb === null) return String(a.title || "").localeCompare(String(b.title || ""));
      if (ta === null) return 1;
      if (tb === null) return -1;
      return mode === "date-asc" ? ta - tb : tb - ta;
    });

    var list = by("catalog-body");
    list.replaceChildren();
    var frag = document.createDocumentFragment();
    rows.forEach(function (r) { frag.appendChild(lectureRow(r)); });
    if (!rows.length) frag.appendChild(emptyState("No lectures match these filters.", "Try a different search or clear the filters."));
    list.appendChild(frag);

    by("catalog-count").textContent = rows.length + " of " + displayRecords.length + " lectures";
    by("reset-filters").hidden = !(q || year || spec || speaker || mode !== "date-desc");
  }

  function fileNumber(name) {
    var s = String(name);
    var m = s.match(/^\s*(\d+)(?:[._ -]|$)/) || s.match(/^Session[_\s-]*(\d+)/i);
    return m ? Number(m[1]) : null;
  }

  function hasDirect(match) {
    return Boolean(match && (match.status === "matched" || match.status === "matched-review") &&
      (match.resources || []).some(function (item) { return provider(item.url); }));
  }

  function fileCard(group) {
    var card = document.createElement("article");
    card.className = "file-card";

    var head = text("div", "file-head");
    var badge = text("div", "file-badge", group.num === null ? "\u2014" : "#" + group.num);
    badge.title = "MEGA order number from the filename";
    var headText = text("div", "file-head-text");
    headText.appendChild(text("h3", "file-title", group.filename));
    head.appendChild(badge);
    head.appendChild(headText);

    var body = text("div", "file-body");
    function field(label, extra) {
      var wrap = text("div", "meta" + (extra ? " " + extra : ""));
      wrap.appendChild(text("span", "meta-label", label));
      var value = text("div", "meta-value");
      wrap.appendChild(value);
      body.appendChild(wrap);
      return value;
    }

    field("Lecture date").textContent = group.lectureDate ? fmtDate(group.lectureDate) : "Not recorded";
    field("Video length").textContent = group.duration || "\u2014";

    var match = field("Catalog match", "file-match");
    var lm = group.linkMatch;
    if (lm && (lm.status === "matched" || lm.status === "matched-review")) {
      match.appendChild(document.createTextNode([lm.title, lm.speaker].filter(Boolean).join(" \u00b7 ")));
      match.appendChild(text("small", "muted-small",
        (lm.status === "matched-review" ? "Review match \u00b7 " : "") +
        (lm.basis || "Filename date and lecturer/topic match") +
        " \u00b7 catalog date " + (fmtDate(lm.date) || "not recorded")));
    } else {
      match.textContent = "No confident match";
    }

    var links = field("Lecture links", "file-links");
    var valid = ((lm && lm.resources) || []).filter(function (item) { return provider(item.url); });
    var chipRow = text("div", "chip-row");
    if (valid.length) {
      var totals = {}, seen = {};
      valid.forEach(function (item) {
        var p = provider(item.url);
        totals[p] = (totals[p] || 0) + 1;
      });
      valid.forEach(function (item) { chipRow.appendChild(chip(item, totals, seen)); });
    } else {
      chipRow.textContent = "No direct link";
    }
    links.appendChild(chipRow);

    card.appendChild(head);
    card.appendChild(body);
    return card;
  }

  var megaGroupsCache = null;

  function megaGroups() {
    if (megaGroupsCache) return megaGroupsCache;
    var groups = new Map();
    videos.forEach(function (v) {
      if (!v.filename) return;
      if (!groups.has(v.filename)) {
        groups.set(v.filename, {
          filename: v.filename, lectureDate: "", duration: "", linkMatch: null,
          specs: [], speakers: [], effectiveDate: ""
        });
      }
      var g = groups.get(v.filename);
      if (v.lectureDate && !g.lectureDate) g.lectureDate = v.lectureDate;
      if (v.screenshotDuration && !g.duration) g.duration = v.screenshotDuration;
      if (hasDirect(v.linkMatch) && !hasDirect(g.linkMatch)) g.linkMatch = v.linkMatch;
      addUnique(g.specs, v.specs);
      addUnique(g.speakers, v.speakers);
      if (!g.effectiveDate && v.effectiveDate) g.effectiveDate = v.effectiveDate;
    });
    megaGroupsCache = Array.from(groups.values())
      .filter(function (g) { return hasDirect(g.linkMatch); })
      .map(function (g) {
        g.num = fileNumber(g.filename);
        if (!g.effectiveDate && g.linkMatch && g.linkMatch.date) g.effectiveDate = g.linkMatch.date;
        g.specs.sort(function (a, b) { return a.localeCompare(b); });
        g.speakers.sort(function (a, b) { return a.localeCompare(b); });
        return g;
      });
    return megaGroupsCache;
  }

  function megaOrderCmp(a, b) {
    if (a.num !== null && b.num === null) return -1;
    if (a.num === null && b.num !== null) return 1;
    if (a.num !== null && a.num !== b.num) return a.num - b.num;
    return String(a.filename).localeCompare(String(b.filename), undefined, { numeric: true, sensitivity: "base" });
  }

  function renderMegaOrder() {
    var q = by("snq").value.trim().toLowerCase();
    var year = by("sn-year").value;
    var spec = by("sn-specialty").value;
    var speaker = by("sn-speaker").value;
    var mode = by("sn-sort").value;
    var all = megaGroups();

    var rows = all.filter(function (g) {
      var lm = g.linkMatch || {};
      if (q && !matchText([g.filename, lm.title, lm.speaker].concat(g.specs, g.speakers).join(" "), q)) return false;
      if (year && String(yearOf(g.effectiveDate) || "") !== year) return false;
      if (spec && g.specs.indexOf(spec) === -1) return false;
      if (speaker && g.speakers.indexOf(speaker) === -1) return false;
      return true;
    });

    rows = sortRows(rows, mode, {
      date: function (g) { return g.effectiveDate; },
      title: function (g) { return g.filename; },
      speakers: function (g) { return g.speakers; },
      tie: megaOrderCmp,
      defaultCmp: megaOrderCmp
    });

    var list = by("screenshot-number-body");
    list.replaceChildren();
    var frag = document.createDocumentFragment();
    rows.forEach(function (g) { frag.appendChild(fileCard(g)); });
    if (!rows.length) frag.appendChild(emptyState("No files match these filters.", "Try a different search or clear the filters."));
    list.appendChild(frag);

    var active = Boolean(q || year || spec || speaker || mode !== "order");
    by("screenshot-number-count").textContent = active
      ? rows.length + " of " + all.length + " files"
      : all.length + " files with direct links";
    by("sn-reset").hidden = !active;
  }

  function initMega() {
    var all = megaGroups();
    addOptions(by("sn-year"), yearsOf(all.map(function (g) { return g.effectiveDate; })));
    addOptions(by("sn-specialty"), uniqueSorted(all.reduce(function (list, g) { return list.concat(g.specs); }, [])));
    addOptions(by("sn-speaker"), uniqueSorted(all.reduce(function (list, g) { return list.concat(g.speakers); }, [])));

    ["snq", "sn-year", "sn-specialty", "sn-speaker", "sn-sort"].forEach(function (id) {
      by(id).addEventListener("input", renderMegaOrder);
    });
    by("sn-reset").addEventListener("click", function () {
      by("snq").value = "";
      by("sn-year").value = "";
      by("sn-specialty").value = "";
      by("sn-speaker").value = "";
      by("sn-sort").value = "order";
      renderMegaOrder();
      by("snq").focus();
    });
    renderMegaOrder();
  }

  function channelRow(item) {
    var row = document.createElement("article");
    row.className = "lecture-row channel-row";
    row.setAttribute("role", "listitem");

    var d = toUTC(item.date);
    var date = document.createElement(d ? "time" : "div");
    date.className = "row-date" + (d ? "" : " is-empty");
    if (d) date.dateTime = d.toISOString().slice(0, 10);
    date.appendChild(text("b", null, d ? String(d.getUTCDate()).padStart(2, "0") : "\u2014"));
    date.appendChild(text("span", null, d ? MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear() : "No date"));

    var main = text("div", "row-main");
    main.appendChild(text("h3", "row-title", item.title_en || "Untitled video"));
    if (item.title_ar) {
      main.appendChild(text("p", "row-sub", "(" + item.title_ar + ")"));
    }
    var meta = text("p", "row-meta");
    if (item.speakers && item.speakers.length) {
      meta.appendChild(text("span", "row-speaker", item.speakers.join(" \u00b7 ")));
    }
    if (item.duration) {
      var dur = text("span", "meta-item");
      if (meta.childNodes.length) dur.appendChild(text("span", "dot"));
      dur.appendChild(text("span", "pill pill-duration", "\u23f1 " + item.duration));
      meta.appendChild(dur);
    }
    (item.specs || []).forEach(function (sub) {
      var spec = text("span", "meta-item");
      spec.appendChild(text("span", "dot"));
      spec.appendChild(text("span", "pill", sub));
      meta.appendChild(spec);
    });
    if (meta.childNodes.length) main.appendChild(meta);

    var links = text("div", "row-links");
    if (provider(item.url)) {
      var a = document.createElement("a");
      a.className = "chip";
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.setProperty("--brand", BRAND.YouTube.color);
      a.style.setProperty("--tint", BRAND.YouTube.tint);
      a.insertAdjacentHTML("afterbegin", ICONS.YouTube);
      a.appendChild(text("span", "chip-name", "Watch on YouTube"));
      links.appendChild(a);
      links.appendChild(shareButton(item.url, item.title_en || item.title_ar || "YouTube video"));
    }

    row.appendChild(date);
    row.appendChild(main);
    row.appendChild(links);
    return row;
  }

  function renderChannel() {
    var q = by("cq").value.trim().toLowerCase();
    var year = by("cyear").value;
    var spec = by("cspec").value;
    var speaker = by("cspeaker").value;
    var mode = by("csort").value;

    var rows = channelItems.filter(function (item) {
      if (q && !matchText([item.title_en, item.title_ar].concat(item.specs || [], item.speakers || []).join(" "), q)) return false;
      if (year && String(yearOf(item.date) || "") !== year) return false;
      if (spec && (item.specs || []).indexOf(spec) === -1) return false;
      if (speaker && (item.speakers || []).indexOf(speaker) === -1) return false;
      return true;
    });

    rows = sortRows(rows, mode, {
      date: function (item) { return item.date; },
      title: function (item) { return item.title_en || item.title_ar; },
      speakers: function (item) { return item.speakers; },
      tie: function (a, b) { return String(a.title_en || "").localeCompare(String(b.title_en || "")); },
      defaultCmp: newestFirst
    });

    var list = by("channel-body");
    list.replaceChildren();
    var frag = document.createDocumentFragment();
    rows.forEach(function (r) { frag.appendChild(channelRow(r)); });
    if (!rows.length) frag.appendChild(emptyState("No videos match these filters.", "Try a different search or clear the filters."));
    list.appendChild(frag);

    var active = Boolean(q || year || spec || speaker || mode !== "date-desc");
    by("channel-count").textContent = rows.length + " of " + channelItems.length + " videos";
    by("creset").hidden = !active;
  }

  function initChannel() {
    addOptions(by("cyear"), yearsOf(channelItems.map(function (item) { return item.date; })));
    addOptions(by("cspec"), uniqueSorted(channelItems.reduce(function (list, item) {
      return list.concat(item.specs || []);
    }, [])));
    addOptions(by("cspeaker"), uniqueSorted(channelItems.reduce(function (list, item) {
      return list.concat(item.speakers || []);
    }, [])));

    ["cq", "cyear", "cspec", "cspeaker", "csort"].forEach(function (id) {
      by(id).addEventListener("input", renderChannel);
    });
    by("creset").addEventListener("click", function () {
      by("cq").value = "";
      by("cyear").value = "";
      by("cspec").value = "";
      by("cspeaker").value = "";
      by("csort").value = "date-desc";
      renderChannel();
      by("cq").focus();
    });
    renderChannel();
  }

  /* ---------- Radiology Interactive Course 2022-2023 ---------- */

  function courseHay(entry) {
    var bits = [
      "s" + entry.session, "session " + entry.session, entry.year, entry.part, entry.title
    ].concat(entry.speakers || [], entry.subspecialties || []);
    (entry.talks || []).forEach(function (t) { bits.push(t.title, t.speaker); });
    return bits.filter(Boolean).join(" ");
  }

  function courseSessionNumber(entry) {
    return /^\d+$/.test(String(entry.session == null ? "" : entry.session)) ? Number(entry.session) : null;
  }

  function coursePartNumber(entry) {
    var m = /^Part\s*(\d+)$/i.exec(String(entry.part || ""));
    return m ? Number(m[1]) : 0;
  }

  function courseCmp(a, b) {
    if (a.e.year !== b.e.year) return a.e.year - b.e.year;
    var sa = courseSessionNumber(a.e), sb = courseSessionNumber(b.e);
    if (sa !== sb) {
      if (sa === null) return 1;
      if (sb === null) return -1;
      return sa - sb;
    }
    var pa = coursePartNumber(a.e), pb = coursePartNumber(b.e);
    if (pa !== pb) return pa - pb;
    return a.i - b.i;
  }

  function courseDefaultCmp(a, b) {
    return courseCmp({ e: a, i: courseSessions.indexOf(a) }, { e: b, i: courseSessions.indexOf(b) });
  }

  function courseChip(url, index, total) {
    var a = document.createElement("a");
    a.className = "chip";
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = "Open this YouTube link in a new tab.";
    a.style.setProperty("--brand", BRAND.YouTube.color);
    a.style.setProperty("--tint", BRAND.YouTube.tint);
    a.insertAdjacentHTML("afterbegin", ICONS.YouTube);
    a.appendChild(text("span", "chip-name", "YouTube"));
    if (total > 1) {
      a.appendChild(document.createTextNode(" "));
      a.appendChild(text("span", "chip-part", String(index + 1)));
    }
    return a;
  }

  function courseShareTitle(entry) {
    var session = "Session " + entry.session + (entry.part ? " " + entry.part : "") +
      (entry.date ? " (" + fmtDate(entry.date) + ")" : "");
    return "Radiology Interactive Course " + entry.year + " \u2014 " + session + " \u2014 " + entry.title;
  }

  function courseRow(entry) {
    var row = document.createElement("article");
    row.className = "lecture-row course-row";
    row.setAttribute("role", "listitem");

    var unknown = entry.session === "??";
    var badge = document.createElement("div");
    badge.className = "row-date course-badge" + (unknown ? " is-unknown" : "");
    badge.title = "Session " + entry.session + (entry.part ? " \u00b7 " + entry.part : "") +
      (entry.date ? " \u00b7 " + fmtDate(entry.date) : "") + " \u00b7 " + entry.year;
    badge.appendChild(text("b", null, "S" + entry.session));
    badge.appendChild(text("span", null, entry.date ? fmtDate(entry.date) : String(entry.year)));
    if (entry.part) badge.appendChild(text("span", "course-part", entry.part));

    var main = text("div", "row-main");
    main.appendChild(text("h3", "row-title", entry.title || "Untitled session"));

    var meta = text("p", "row-meta");
    meta.appendChild(text("span", "row-speaker", (entry.speakers || []).join(" \u00b7 ") || "Lecturer not recorded"));
    (entry.subspecialties || []).forEach(function (sub) {
      var item = text("span", "meta-item");
      item.appendChild(text("span", "dot"));
      item.appendChild(text("span", "pill course-pill", sub));
      meta.appendChild(item);
    });
    main.appendChild(meta);

    var talks = Array.isArray(entry.talks) ? entry.talks : [];
    var topics = [];
    talks.forEach(function (t) { if (t && t.title && topics.indexOf(t.title) === -1) topics.push(t.title); });
    if (talks.length > 1 && topics.length > 1) {
      var list = text("ul", "course-talks");
      list.setAttribute("aria-label", "Talks in this session");
      talks.forEach(function (t) {
        if (!t || (!t.title && !t.speaker)) return;
        var li = text("li");
        if (t.title) li.appendChild(text("span", "talk-topic", t.title));
        if (t.speaker) li.appendChild(text("span", "talk-speaker", t.speaker));
        list.appendChild(li);
      });
      main.appendChild(list);
    }

    var links = text("div", "row-links");
    var urls = (Array.isArray(entry.links) ? entry.links : []).filter(function (url) { return provider(url); });
    urls.forEach(function (url, index) { links.appendChild(courseChip(url, index, urls.length)); });
    if (urls.length) links.appendChild(shareButton(urls[0], courseShareTitle(entry)));

    row.appendChild(badge);
    row.appendChild(main);
    row.appendChild(links);
    return row;
  }

  function renderCourse() {
    var q = by("course-q").value.trim().toLowerCase();
    var year = by("course-year").value;
    var spec = by("course-specialty").value;
    var speaker = by("course-speaker").value;
    var mode = by("course-sort").value;

    var rows = courseSessions.map(function (e, i) { return { e: e, i: i }; }).filter(function (x) {
      var e = x.e;
      if (q && !matchText(courseHay(e), q)) return false;
      if (year && String(e.year) !== year) return false;
      if (spec && (e.subspecialties || []).indexOf(spec) === -1) return false;
      if (speaker && (e.speakers || []).indexOf(speaker) === -1) return false;
      return true;
    }).sort(function (a, b) {
      if (mode === "title") {
        return String(a.e.title || "").localeCompare(String(b.e.title || "")) || courseCmp(a, b);
      }
      if (mode === "speaker") {
        var sa = firstSpeaker(a.e.speakers), sb = firstSpeaker(b.e.speakers);
        if (!sa && !sb) return String(a.e.title || "").localeCompare(String(b.e.title || "")) || courseCmp(a, b);
        if (!sa) return 1;
        if (!sb) return -1;
        return sa.localeCompare(sb) || String(a.e.title || "").localeCompare(String(b.e.title || "")) || courseCmp(a, b);
      }
      var c = courseCmp(a, b);
      return mode === "session-desc" ? -c : c;
    });

    var list = by("course-body");
    list.replaceChildren();
    var frag = document.createDocumentFragment();
    rows.forEach(function (x) { frag.appendChild(courseRow(x.e)); });
    if (!rows.length) frag.appendChild(emptyState("No sessions match these filters.", "Try a different search or clear the filters."));
    list.appendChild(frag);

    by("course-count").textContent = rows.length + " of " + courseSessions.length + " sessions";
    by("course-reset").hidden = !(q || year || spec || speaker || mode !== "session-asc");
  }

  function initCourse() {
    var years = Array.from(new Set(courseSessions.map(function (e) { return e.year; }).filter(Boolean)))
      .sort(function (a, b) { return b - a; });
    addOptions(by("course-year"), years);

    var specs = Array.from(new Set(courseSessions.reduce(function (all, e) {
      return all.concat(e.subspecialties || []);
    }, []))).sort(function (a, b) { return a.localeCompare(b); });
    addOptions(by("course-specialty"), specs);

    var speakers = Array.from(new Set(courseSessions.reduce(function (all, e) {
      return all.concat(e.speakers || []);
    }, []))).sort(function (a, b) { return a.localeCompare(b); });
    addOptions(by("course-speaker"), speakers);

    ["course-q", "course-year", "course-specialty", "course-speaker", "course-sort"].forEach(function (id) {
      by(id).addEventListener("input", renderCourse);
    });
    by("course-reset").addEventListener("click", function () {
      by("course-q").value = "";
      by("course-year").value = "";
      by("course-specialty").value = "";
      by("course-speaker").value = "";
      by("course-sort").value = "session-asc";
      renderCourse();
      by("course-q").focus();
    });
    renderCourse();
  }

  /* ---------- Global search across all sections ---------- */

  function matchYear(raw, year) {
    if (!year) return true;
    var d = toUTC(raw);
    return Boolean(d && String(d.getUTCFullYear()) === year);
  }

  function parseDateQuery(q) {
    // supports: 21-12-2024, 21/12/2024, 21.12.2024, 2024-12-21
    var m2 = q.match(/(?:^|[^\d])(\d{4})-(\d{1,2})-(\d{1,2})(?=$|[^\d])/);
    if (m2) return { d: +m2[3], m: +m2[2], y: +m2[1] };
    var m = q.match(/(?:^|[^\d])(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})(?=$|[^\d])/);
    if (m) {
      var y = +m[3]; if (y < 100) y += 2000;
      return { d: +m[1], m: +m[2], y: y }; // m[1]=day m[2]=month in D-M-Y input
    }
    return null;
  }

  function matchDate(raw, dq) {
    if (!dq) return true;
    var d = toUTC(raw);
    if (!d) return false;
    return d.getUTCDate() === dq.d && d.getUTCMonth() + 1 === dq.m && d.getUTCFullYear() === dq.y;
  }

  function specsOfLecture(r) {
    return splitSpecs(r && r.subspecialty);
  }

  function speakersOfLecture(r) {
    return splitPipe(r && r.speaker);
  }

  function globalLectureHit(r, q, year, spec, speaker, dq) {
    var subs = specsOfLecture(r);
    var names = speakersOfLecture(r);
    if (!matchYear(r.date, year)) return false;
    if (spec && subs.indexOf(spec) === -1) return false;
    if (speaker && names.indexOf(speaker) === -1) return false;
    if (dq) return matchDate(r.date, dq);
    return matchText([r.title, r.speaker, r.subspecialty, r.importantNote].concat(subs, names).join(" "), q);
  }

  function globalFileHit(g, q, year, spec, speaker, dq) {
    if (!matchYear(g.effectiveDate, year)) return false;
    if (spec && (g.specs || []).indexOf(spec) === -1) return false;
    if (speaker && (g.speakers || []).indexOf(speaker) === -1) return false;
    if (dq) return matchDate(g.effectiveDate, dq);
    var lm = g.linkMatch || {};
    return matchText([g.filename, lm.title, lm.speaker].concat(g.specs || [], g.speakers || []).join(" "), q);
  }

  function globalChannelHit(item, q, year, spec, speaker, dq) {
    if (!matchYear(item.date, year)) return false;
    if (spec && (item.specs || []).indexOf(spec) === -1) return false;
    if (speaker && (item.speakers || []).indexOf(speaker) === -1) return false;
    if (dq) return matchDate(item.date, dq);
    return matchText([item.title_en, item.title_ar].concat(item.specs || [], item.speakers || []).join(" "), q);
  }

  function globalCourseHit(entry, q, year, spec, speaker, dq) {
    if (year && String(entry.year) !== year) return false;
    if (spec && (entry.subspecialties || []).indexOf(spec) === -1) return false;
    if (speaker && (entry.speakers || []).indexOf(speaker) === -1) return false;
    if (dq) return matchDate(entry.date, dq);
    return matchText(courseHay(entry), q);
  }

  function globalGroupHeading(name, count) {
    var h = text("h4", "global-group");
    h.appendChild(document.createTextNode(name));
    h.appendChild(text("span", "global-group-count", " " + count));
    return h;
  }

  function renderGlobal() {
    var q = by("gq").value.trim();
    var year = by("gyear").value;
    var spec = by("gspec").value;
    var speaker = by("gspeaker").value;
    var mode = by("gsort").value;
    var dq = parseDateQuery(q);

    var list = by("global-body");
    list.replaceChildren();
    var active = Boolean(q || year || spec || speaker || mode !== "default");
    if (!active) {
      list.appendChild(emptyState("Search across the whole library", "Type above to search lectures, MEGA files, YouTube videos, and interactive course sessions at once, filter by specialty, or search a date like 21-12-2024."));
      by("global-count").textContent = lectureTotal + " lectures & videos";
      by("greset").hidden = true;
      return;
    }

    var frag = document.createDocumentFragment();
    var total = 0;

    var lectures = sortRows(displayRecords.filter(function (r) {
      return globalLectureHit(r, q, year, spec, speaker, dq);
    }), mode, {
      date: function (r) { return r.date; },
      title: function (r) { return r.title; },
      speakers: function (r) { return speakersOfLecture(r); },
      tie: function (a, b) { return String(a.title || "").localeCompare(String(b.title || "")); },
      defaultCmp: newestFirst
    });
    if (lectures.length) {
      frag.appendChild(globalGroupHeading("Lecture catalog", lectures.length));
      var lf = document.createDocumentFragment();
      lectures.forEach(function (r) { lf.appendChild(lectureRow(r)); });
      frag.appendChild(lf);
      total += lectures.length;
    }

    var files = sortRows(megaGroups().filter(function (g) {
      return globalFileHit(g, q, year, spec, speaker, dq);
    }), mode, {
      date: function (g) { return g.effectiveDate; },
      title: function (g) { return g.filename; },
      speakers: function (g) { return g.speakers; },
      tie: megaOrderCmp,
      defaultCmp: megaOrderCmp
    });
    if (files.length) {
      frag.appendChild(globalGroupHeading("MEGA order files", files.length));
      var ff = document.createDocumentFragment();
      files.forEach(function (g) { ff.appendChild(fileCard(g)); });
      frag.appendChild(ff);
      total += files.length;
    }

    var ch = sortRows(channelItems.filter(function (item) {
      return globalChannelHit(item, q, year, spec, speaker, dq);
    }), mode, {
      date: function (item) { return item.date; },
      title: function (item) { return item.title_en || item.title_ar; },
      speakers: function (item) { return item.speakers; },
      tie: function (a, b) { return String(a.title_en || "").localeCompare(String(b.title_en || "")); },
      defaultCmp: newestFirst
    });
    if (ch.length) {
      frag.appendChild(globalGroupHeading("YouTube channel videos", ch.length));
      var cf = document.createDocumentFragment();
      ch.forEach(function (item) { cf.appendChild(channelRow(item)); });
      frag.appendChild(cf);
      total += ch.length;
    }

    var bh = [];
    benhaPlaylists.forEach(function (pl) {
      (pl.videos || []).forEach(function (v) {
        if (globalChannelHit(v, q, year, spec, speaker, dq)) bh.push({ pl: pl.name, v: v });
      });
    });
    bh = sortRows(bh, mode, {
      date: function (hit) { return hit.v.date; },
      title: function (hit) { return hit.v.title_en || hit.v.title_ar; },
      speakers: function (hit) { return hit.v.speakers; },
      tie: function (a, b) { return String(a.v.title_en || "").localeCompare(String(b.v.title_en || "")); },
      defaultCmp: function (a, b) { return newestFirst(a.v, b.v); }
    });
    if (bh.length) {
      frag.appendChild(globalGroupHeading("Benha University playlists", bh.length));
      var bf = document.createDocumentFragment();
      bh.forEach(function (hit) {
        var row = channelRow(hit.v);
        var plMeta = text("p", "row-meta benha-pl-name", "Playlist: " + hit.pl);
        row.querySelector(".row-main").appendChild(plMeta);
        bf.appendChild(row);
      });
      frag.appendChild(bf);
      total += bh.length;
    }

    var cs = sortRows(courseSessions.filter(function (e) {
      return globalCourseHit(e, q, year, spec, speaker, dq);
    }), mode, {
      date: function (e) { return e.date; },
      title: function (e) { return e.title; },
      speakers: function (e) { return e.speakers; },
      tie: courseDefaultCmp,
      defaultCmp: courseDefaultCmp
    });
    if (cs.length) {
      frag.appendChild(globalGroupHeading("Radiology Interactive Course 2022-2023", cs.length));
      var cof = document.createDocumentFragment();
      cs.forEach(function (e) { cof.appendChild(courseRow(e)); });
      frag.appendChild(cof);
      total += cs.length;
    }

    if (!total) {
      frag.appendChild(emptyState("No matches anywhere in the library", "Try a different term, or search in Arabic."));
    }
    list.appendChild(frag);

    by("global-count").textContent = total + " result" + (total === 1 ? "" : "s") + " across the library";
    by("greset").hidden = !active;
  }

  function initGlobal() {
    var mega = megaGroups();
    var benhaVideos = benhaPlaylists.reduce(function (all, p) {
      return all.concat(p.videos || []);
    }, []);

    var yearValues = []
      .concat(displayRecords.map(function (r) { return yearOf(r.date); }))
      .concat(mega.map(function (g) { return yearOf(g.effectiveDate); }))
      .concat(channelItems.map(function (item) { return yearOf(item.date); }))
      .concat(benhaVideos.map(function (v) { return yearOf(v.date); }))
      .concat(courseSessions.map(function (e) { return Number(e.year) || null; }));
    var years = Array.from(new Set(yearValues.filter(Boolean))).sort(function (a, b) { return b - a; });
    addOptions(by("gyear"), years);

    var specValues = []
      .concat(displayRecords.reduce(function (all, r) { return all.concat(specsOfLecture(r)); }, []))
      .concat(courseSessions.reduce(function (all, e) {
        return all.concat((e.subspecialties || []).map(canonicalSpec));
      }, []))
      .concat(mega.reduce(function (all, g) { return all.concat(g.specs); }, []))
      .concat(channelItems.reduce(function (all, item) { return all.concat(item.specs || []); }, []))
      .concat(benhaVideos.reduce(function (all, v) { return all.concat(v.specs || []); }, []));
    addOptions(by("gspec"), uniqueSorted(specValues));

    var speakerValues = []
      .concat(displayRecords.reduce(function (all, r) { return all.concat(speakersOfLecture(r)); }, []))
      .concat(courseSessions.reduce(function (all, e) { return all.concat(e.speakers || []); }, []))
      .concat(mega.reduce(function (all, g) { return all.concat(g.speakers); }, []))
      .concat(channelItems.reduce(function (all, item) { return all.concat(item.speakers || []); }, []))
      .concat(benhaVideos.reduce(function (all, v) { return all.concat(v.speakers || []); }, []));
    addOptions(by("gspeaker"), uniqueSorted(speakerValues));

    ["gq", "gyear", "gspec", "gspeaker", "gsort"].forEach(function (id) {
      by(id).addEventListener("input", renderGlobal);
    });
    by("greset").addEventListener("click", function () {
      by("gq").value = "";
      by("gyear").value = "";
      by("gspec").value = "";
      by("gspeaker").value = "";
      by("gsort").value = "default";
      renderGlobal();
      by("gq").focus();
    });
    renderGlobal();
  }

  /* ---------- Benha playlists section ---------- */

  function benhaVideoRow(item) {
    var row = document.createElement("article");
    row.className = "playlist-video";

    var d = toUTC(item.date);
    var date = document.createElement(d ? "time" : "div");
    date.className = "row-date" + (d ? "" : " is-empty");
    if (d) date.dateTime = d.toISOString().slice(0, 10);
    date.appendChild(text("b", null, d ? String(d.getUTCDate()).padStart(2, "0") : "\u2014"));
    date.appendChild(text("span", null, d ? MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear() : "No date"));

    var main = text("div", "row-main");
    main.appendChild(text("h3", "row-title", item.title_en || "Untitled video"));
    if (item.title_ar) main.appendChild(text("p", "row-sub", "(" + item.title_ar + ")"));
    var meta = text("p", "row-meta");
    if (item.speakers && item.speakers.length) {
      meta.appendChild(text("span", "row-speaker", item.speakers.join(" \u00b7 ")));
    }
    if (item.duration) {
      var dur = text("span", "meta-item");
      if (meta.childNodes.length) dur.appendChild(text("span", "dot"));
      dur.appendChild(text("span", "pill pill-duration", "\u23f1 " + item.duration));
      meta.appendChild(dur);
    }
    (item.specs || []).forEach(function (sub) {
      var spec = text("span", "meta-item");
      spec.appendChild(text("span", "dot"));
      spec.appendChild(text("span", "pill", sub));
      meta.appendChild(spec);
    });
    if (meta.childNodes.length) main.appendChild(meta);

    var links = text("div", "row-links");
    if (provider(item.url)) {
      var a = document.createElement("a");
      a.className = "chip";
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.setProperty("--brand", BRAND.YouTube.color);
      a.style.setProperty("--tint", BRAND.YouTube.tint);
      a.insertAdjacentHTML("afterbegin", ICONS.YouTube);
      a.appendChild(text("span", "chip-name", "Watch"));
      links.appendChild(a);
      links.appendChild(shareButton(item.url, item.title_en || item.title_ar || "Benha playlist video"));
    }

    row.appendChild(date);
    row.appendChild(main);
    row.appendChild(links);
    return row;
  }

  function playlistCard(pl, index, open, countLabel, onToggle) {
    var card = document.createElement("article");
    card.className = "playlist-card" + (open ? " is-open" : "");
    card.dataset.playlist = String(index);

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "playlist-head";
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.setAttribute("aria-controls", "benha-pl-" + index);
    btn.appendChild(text("span", "playlist-index", String(index + 1)));
    var titleWrap = text("span", "playlist-title");
    titleWrap.textContent = pl.name;
    btn.appendChild(titleWrap);
    btn.appendChild(text("span", "playlist-meta", countLabel || (pl.count + (pl.count === 1 ? " video" : " videos"))));
    btn.insertAdjacentHTML("beforeend", '<svg class="playlist-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');

    btn.addEventListener("click", function () {
      var openNow = card.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", openNow ? "true" : "false");
      if (onToggle) onToggle(openNow);
    });

    var body = text("div", "playlist-body");
    body.id = "benha-pl-" + index;
    var list = text("div", "playlist-videos");
    pl.videos.forEach(function (v) { list.appendChild(benhaVideoRow(v)); });
    body.appendChild(list);

    card.appendChild(btn);
    card.appendChild(body);
    return card;
  }

  var benhaOpen = new Set();
  var benhaFiltering = false;

  function renderBenha() {
    var q = by("bq").value.trim();
    var year = by("byear").value;
    var spec = by("bspec").value;
    var speaker = by("bspeaker").value;
    var mode = by("bsort").value;
    var filtering = Boolean(q || year || spec || speaker);
    var active = filtering || mode !== "playlist";

    if (filtering && !benhaFiltering) {
      benhaPlaylists.forEach(function (_, i) { benhaOpen.add(i); });
    } else if (!filtering && benhaFiltering) {
      benhaOpen.clear();
    }
    benhaFiltering = filtering;

    var entries = [];
    var matchedVideos = 0;
    benhaPlaylists.forEach(function (pl, i) {
      var plMatch = !q || matchText(pl.name, q);
      var videos = (pl.videos || []).filter(function (v) {
        if (!plMatch && !matchText([v.title_en, v.title_ar].concat(v.specs || [], v.speakers || []).join(" "), q)) return false;
        if (year && String(yearOf(v.date) || "") !== year) return false;
        if (spec && (v.specs || []).indexOf(spec) === -1) return false;
        if (speaker && (v.speakers || []).indexOf(speaker) === -1) return false;
        return true;
      });
      if (!videos.length) return;
      matchedVideos += videos.length;
      entries.push({ pl: pl, i: i, videos: videos });
    });

    entries = sortRows(entries, mode, {
      date: function (e) {
        var best = "";
        e.videos.forEach(function (v) {
          if (!toUTC(v.date)) return;
          if (!best || compareDates(v.date, best, false) < 0) best = v.date;
        });
        return best;
      },
      title: function (e) { return e.pl.name; },
      speakers: function (e) {
        var names = [];
        e.videos.forEach(function (v) { addUnique(names, v.speakers || []); });
        names.sort(function (a, b) { return a.localeCompare(b); });
        return names;
      },
      tie: function (a, b) { return a.i - b.i; },
      defaultCmp: function (a, b) { return a.i - b.i; }
    });

    var list = by("benha-body");
    list.replaceChildren();
    var frag = document.createDocumentFragment();
    entries.forEach(function (entry) {
      var pl = entry.pl;
      var shown = entry.videos;
      var countLabel = filtering
        ? shown.length + " of " + (pl.videos || []).length + " videos"
        : pl.count + (pl.count === 1 ? " video" : " videos");
      frag.appendChild(playlistCard(
        { name: pl.name, videos: shown, count: shown.length },
        entry.i,
        benhaOpen.has(entry.i),
        countLabel,
        function (openNow) {
          if (openNow) benhaOpen.add(entry.i); else benhaOpen.delete(entry.i);
        }
      ));
    });

    if (active && !entries.length) {
      frag.appendChild(emptyState("No playlists or videos match.", "Try a different term or clear the filters."));
    }
    list.appendChild(frag);

    by("benha-count").textContent = filtering
      ? matchedVideos + (matchedVideos === 1 ? " matching video" : " matching videos")
      : benhaPlaylists.length + " playlists \u00b7 " +
        benhaPlaylists.reduce(function (n, p) { return n + p.count; }, 0) + " videos";
    by("breset").hidden = !active;
  }

  function initBenha() {
    var allVideos = benhaPlaylists.reduce(function (all, p) { return all.concat(p.videos || []); }, []);
    addOptions(by("byear"), yearsOf(allVideos.map(function (v) { return v.date; })));
    addOptions(by("bspec"), uniqueSorted(allVideos.reduce(function (all, v) { return all.concat(v.specs || []); }, [])));
    addOptions(by("bspeaker"), uniqueSorted(allVideos.reduce(function (all, v) { return all.concat(v.speakers || []); }, [])));

    ["bq", "byear", "bspec", "bspeaker", "bsort"].forEach(function (id) {
      by(id).addEventListener("input", renderBenha);
    });
    by("breset").addEventListener("click", function () {
      by("bq").value = "";
      by("byear").value = "";
      by("bspec").value = "";
      by("bspeaker").value = "";
      by("bsort").value = "playlist";
      renderBenha();
      by("bq").focus();
    });
    renderBenha();
  }

  var courseLinkCount = 0;
  courseSessions.forEach(function (e) {
    (e.links || []).forEach(function (url) {
      var p = provider(url);
      if (p) {
        courseLinkCount += 1;
        platforms.add(p);
      }
    });
  });
  var benhaVideoTotal = benhaPlaylists.reduce(function (n, p) { return n + p.count; }, 0);
  var courseTotal = courseSessions.length;
  var lectureTotal = displayRecords.length + channelItems.length + benhaVideoTotal + courseTotal;
  var totalLinks = linkCount + courseLinkCount;
  by("stat-lectures").textContent = lectureTotal;
  by("stat-links").textContent = totalLinks;
  by("stat-playlists").textContent = benhaPlaylists.length;
  by("stat-platforms").textContent = platforms.size;
  by("lede-lectures").textContent = lectureTotal;
  by("lede-catalog").textContent = displayRecords.length;
  by("lede-links").textContent = totalLinks;
  by("lede-playlists").textContent = benhaPlaylists.length;
  by("lede-videos").textContent = channelItems.length + benhaVideoTotal + courseTotal;

  if (toUTC(catalog.asOf)) {
    by("last-updated").textContent = fmtDate(catalog.asOf);
    by("last-updated").dateTime = catalog.asOf;
  }

  ["q", "year", "specialty", "speaker", "sort"].forEach(function (id) {
    by(id).addEventListener("input", renderCatalog);
  });

  by("reset-filters").addEventListener("click", function () {
    by("q").value = "";
    by("year").value = "";
    by("specialty").value = "";
    by("speaker").value = "";
    by("sort").value = "date-desc";
    renderCatalog();
    by("q").focus();
  });

  /* ---------- Top navigation bar ---------- */

  function initTopbar() {
    var topbar = by("topbar");
    if (!topbar) return;
    var progress = by("topbar-progress");
    var contactMenu = by("contact-menu");
    var contactSummary = contactMenu ? contactMenu.querySelector("summary") : null;
    var homeLink = topbar.querySelector(".topbar-link[data-nav='home']");
    var sectionLinks = Array.prototype.slice.call(topbar.querySelectorAll(".topbar-link[data-section]"));
    var sectionPairs = sectionLinks.map(function (link) {
      return { link: link, sec: document.getElementById(link.getAttribute("data-section")) };
    }).filter(function (pair) { return !!pair.sec; });

    function reduceMotion() {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    function closeContact() {
      if (contactMenu && contactMenu.open) contactMenu.open = false;
    }
    function revealLink(link) {
      var strip = link && link.parentNode;
      if (!strip || strip.scrollWidth <= strip.clientWidth + 1) return;
      var sr = strip.getBoundingClientRect();
      var lr = link.getBoundingClientRect();
      if (lr.left >= sr.left && lr.right <= sr.right) return;
      var target = strip.scrollLeft + (lr.left - sr.left) - (strip.clientWidth - lr.width) / 2;
      target = Math.max(0, Math.min(strip.scrollWidth - strip.clientWidth, target));
      try { strip.scrollTo({ left: target, behavior: reduceMotion() ? "auto" : "smooth" }); }
      catch (e) { strip.scrollLeft = target; }
    }
    function setActive(id) {
      if (homeLink) {
        var isHome = !id;
        homeLink.classList.toggle("is-active", isHome);
        if (isHome) {
          homeLink.setAttribute("aria-current", "page");
          revealLink(homeLink);
        } else homeLink.removeAttribute("aria-current");
      }
      sectionPairs.forEach(function (pair) {
        var on = pair.sec.id === id;
        pair.link.classList.toggle("is-active", on);
        if (on) {
          pair.link.setAttribute("aria-current", "location");
          revealLink(pair.link);
        } else pair.link.removeAttribute("aria-current");
      });
    }
    var activeId = null;
    function updateTopbar() {
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      var doc = document.documentElement;
      var max = Math.max(0, doc.scrollHeight - window.innerHeight);
      if (progress) progress.value = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      topbar.classList.toggle("is-scrolled", y > 14);
      var threshold = topbar.offsetHeight + 96;
      var current = null;
      for (var i = 0; i < sectionPairs.length; i++) {
        if (sectionPairs[i].sec.getBoundingClientRect().top <= threshold) current = sectionPairs[i].sec.id;
        else break;
      }
      if (max > 0 && y >= max - 2 && sectionPairs.length) current = sectionPairs[sectionPairs.length - 1].sec.id;
      if (current !== activeId) {
        activeId = current;
        setActive(current);
      }
    }
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        updateTopbar();
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("load", updateTopbar);

    function openSection(id) {
      var sec = document.getElementById(id);
      if (!sec) return null;
      if (sec.classList.contains("is-collapsed")) {
        var head = sec.querySelector(".section-head");
        if (head) head.click();
      }
      return sec;
    }
    function focusGlobalSearch() {
      closeContact();
      var sec = openSection("search-all");
      var input = by("gq");
      if (sec && sec.scrollIntoView) {
        try { sec.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }); }
        catch (e) { sec.scrollIntoView(true); }
      }
      if (!input) return;
      var doFocus = function () {
        try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
        if (input.select) { try { input.select(); } catch (e) {} }
      };
      if (reduceMotion()) doFocus();
      else window.setTimeout(doFocus, 30);
    }

    sectionLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        closeContact();
        openSection(link.getAttribute("data-section"));
      });
    });
    if (homeLink) homeLink.addEventListener("click", closeContact);

    var searchBtn = by("topbar-search");
    if (searchBtn) searchBtn.addEventListener("click", focusGlobalSearch);

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && contactMenu && contactMenu.open) {
        e.preventDefault();
        closeContact();
        if (contactSummary) contactSummary.focus();
        return;
      }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== "/") return;
      var t = e.target;
      var tag = t && t.tagName ? String(t.tagName).toUpperCase() : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
      e.preventDefault();
      focusGlobalSearch();
    });

    if (contactMenu) {
      document.addEventListener("click", function (e) {
        if (contactMenu.open && !contactMenu.contains(e.target)) closeContact();
      });
      Array.prototype.forEach.call(contactMenu.querySelectorAll("a"), function (a) {
        a.addEventListener("click", closeContact);
      });
    }

    setActive(null);
    updateTopbar();
  }

  /* ---------- Collapsible sections ---------- */

  function initCollapsible() {
    var sections = document.querySelectorAll("section.panel");
    sections.forEach(function (sec) {
      var head = sec.querySelector(".section-head");
      var body = sec.querySelector(".section-body");
      var toggle = sec.querySelector(".section-toggle");
      if (!head || !body) return;
      sec.classList.add("section");

      head.setAttribute("role", "button");
      head.setAttribute("tabindex", "0");
      head.setAttribute("aria-expanded", "false");
      if (body.id) head.setAttribute("aria-controls", body.id);

      var setState = function (collapsed) {
        sec.classList.toggle("is-collapsed", collapsed);
        body.hidden = collapsed;
        head.setAttribute("aria-expanded", collapsed ? "false" : "true");
        if (toggle) toggle.textContent = collapsed ? "Expand" : "Collapse";
      };

      // the main search starts open; every other section starts collapsed
      setState(!sec.hasAttribute("data-default-open"));

      head.addEventListener("click", function () {
        setState(!sec.classList.contains("is-collapsed"));
      });
      head.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          head.click();
        }
      });
    });
  }

  function expandHashSection() {
    var id = (location.hash || "").replace(/^#/, "");
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    var sec = target.closest ? target.closest("section.panel") : null;
    if (!sec || !sec.classList.contains("is-collapsed")) return;
    var head = sec.querySelector(".section-head");
    if (head) head.click();
  }

  /* ---------- Theme toggle ---------- */

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("ebr-theme", theme); } catch (e) {}
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("ebr-theme"); } catch (e) {}
    applyTheme(saved === "light" ? "light" : "dark");
    by("theme-toggle").addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      applyTheme(next);
    });
  }

  var toTop = by("to-top");
  window.addEventListener("scroll", function () {
    toTop.classList.toggle("is-visible", window.scrollY > 700);
  }, { passive: true });
  toTop.addEventListener("click", function () {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });

  renderCatalog();
  initMega();
  initChannel();
  initCourse();
  initGlobal();
  initBenha();
  initCollapsible();
  window.addEventListener("hashchange", expandHashSection);
  expandHashSection();
  initTheme();
  initTopbar();
})();