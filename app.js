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
        var sa = String(a.speaker || "").trim();
        var sb = String(b.speaker || "").trim();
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

  function renderMegaOrder() {
    var q = by("snq").value.trim().toLowerCase();
    var groups = new Map();

    videos.forEach(function (v) {
      if (!v.filename) return;
      if (!groups.has(v.filename)) {
        groups.set(v.filename, { filename: v.filename, lectureDate: "", duration: "", linkMatch: null });
      }
      var g = groups.get(v.filename);
      if (v.lectureDate && !g.lectureDate) g.lectureDate = v.lectureDate;
      if (v.screenshotDuration && !g.duration) g.duration = v.screenshotDuration;
      if (hasDirect(v.linkMatch) && !hasDirect(g.linkMatch)) g.linkMatch = v.linkMatch;
    });

    var ordered = Array.from(groups.values())
      .filter(function (g) { return hasDirect(g.linkMatch); })
      .map(function (g) { return Object.assign({}, g, { num: fileNumber(g.filename) }); })
      .sort(function (a, b) {
        if (a.num !== null && b.num === null) return -1;
        if (a.num === null && b.num !== null) return 1;
        if (a.num !== null && a.num !== b.num) return a.num - b.num;
        return String(a.filename).localeCompare(String(b.filename), undefined, { numeric: true, sensitivity: "base" });
      });

    var rows = ordered.filter(function (g) { return matchText(g.filename, q); });
    var list = by("screenshot-number-body");
    list.replaceChildren();
    var frag = document.createDocumentFragment();
    rows.forEach(function (g) { frag.appendChild(fileCard(g)); });
    if (!rows.length) frag.appendChild(emptyState("No files match this search.", "Clear the search to see all files."));
    list.appendChild(frag);

    by("screenshot-number-count").textContent = q
      ? rows.length + " of " + ordered.length + " files"
      : ordered.length + " files with direct links";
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
    if (item.duration) {
      main.appendChild(text("p", "row-meta", "\u23f1 Duration: " + item.duration));
    }

    var links = text("div", "row-links");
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

    row.appendChild(date);
    row.appendChild(main);
    row.appendChild(links);
    return row;
  }

  function renderChannel() {
    var q = by("cq").value.trim().toLowerCase();
    var year = by("cyear").value;
    var mode = by("csort").value;

    var rows = channelItems.filter(function (item) {
      if (q) {
        var hay = [item.title_en, item.title_ar].filter(Boolean).join(" ");
        if (!matchText(hay, q)) return false;
      }
      if (year) {
        var d = toUTC(item.date);
        if (!d || String(d.getUTCFullYear()) !== year) return false;
      }
      return true;
    }).sort(function (a, b) {
      if (mode === "title") return String(a.title_en || "").localeCompare(String(b.title_en || ""));
      var da = toUTC(a.date), db = toUTC(b.date);
      var ta = da ? da.getTime() : null, tb = db ? db.getTime() : null;
      if (ta === null && tb === null) return String(a.title_en || "").localeCompare(String(b.title_en || ""));
      if (ta === null) return 1;
      if (tb === null) return -1;
      return mode === "date-asc" ? ta - tb : tb - ta;
    });

    var list = by("channel-body");
    list.replaceChildren();
    var frag = document.createDocumentFragment();
    rows.forEach(function (r) { frag.appendChild(channelRow(r)); });
    if (!rows.length) frag.appendChild(emptyState("No videos match these filters.", "Try a different search or clear the filters."));
    list.appendChild(frag);

    by("channel-count").textContent = rows.length + " of " + channelItems.length + " videos";
    by("creset").hidden = !(q || year || mode !== "date-desc");
  }

  function initChannel() {
    var years = Array.from(new Set(channelItems.map(function (item) {
      var d = toUTC(item.date);
      return d ? d.getUTCFullYear() : null;
    }).filter(Boolean))).sort(function (a, b) { return b - a; });
    addOptions(by("cyear"), years);

    ["cq", "cyear", "csort"].forEach(function (id) {
      by(id).addEventListener("input", renderChannel);
    });
    by("creset").addEventListener("click", function () {
      by("cq").value = "";
      by("cyear").value = "";
      by("csort").value = "date-desc";
      renderChannel();
      by("cq").focus();
    });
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

  function courseSorted(entries) {
    return entries.map(function (e, i) { return { e: e, i: i }; })
      .sort(courseCmp)
      .map(function (x) { return x.e; });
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
    var urls = Array.isArray(entry.links) ? entry.links : [];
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
        var sa = (a.e.speakers || [])[0] || "", sb = (b.e.speakers || [])[0] || "";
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

  var SPEC_RULES = [
    { spec: "Cardiac", kw: ["cardiac", "coronary", "cardiom", "heart", "cardio", "قلب", "قلبية"] },
    { spec: "Chest", kw: ["chest", "lung", "thorax", "pulmonary", "mediastin", "pleural", "respiratory", "صدر", "رئة", "رئوي", "رئوية"] },
    { spec: "Breast", kw: ["breast", "mammo", "mamm", "ثدي", "ثدى"] },
    { spec: "MSK", kw: ["msk", "musculoskelet", "bone", "knee", "shoulder", "arthrography", "ankle", "wrist", "joint", "skeletal", "spine", "عظام", "عظمي", "مفاصل", "ركبة", "كتف"] },
    { spec: "Neuro", kw: ["neuro", "brain", "intracranial", "cns", "spinal cord", "transcranial", "white matter", "multiple sclerosis", "sellar", "inner ear", "neuroimaging", "head & neck", "مخ", "دماغ", "أعصاب", "عصبي", "عصبية"] },
    { spec: "Female", kw: ["female", "uterus", "obstetr", "fetal", "trimester", "twin", "pregnancy", "pelvic", "hysterosalping", "hsg", "placenta", "hydrops", "نساء", "أنثى", "رحم", "حمل", "جنين", "حوض"] },
    { spec: "Pediatric", kw: ["pediatric", "paediatric", "children", "child", "أطفال", "طفل"] },
    { spec: "Interventional", kw: ["interven", "embolization", "biopsy", "vascular", "hcc", "تدخل", "تداخل", "قسطرة", "أوعية", "وعائي"] },
    { spec: "Genitourinary", kw: ["renal", "genitourinary", "kidney", "urinary", "urology", "urologic", "كلى", "كلوي", "مسالك", "بول"] },
    { spec: "GIT", kw: ["git", "gastro", "liver", "hepato", "biliary", "spleen", "gall", "gallbladder", "gallstone", "gallstones", "gall stone", "pancreas", "anorectal", "intestine", "bowel", "كبد", "مرارة", "بنكرياس", "أمعاء", "قولون", "هضمي"] },
    { spec: "Thyroid", kw: ["thyroid", "درقية", "غدة درقية"] },
    { spec: "Nuclear", kw: ["nuclear", "gamma", "pet ct", "pet/ct", "نووي", "ذري"] }
  ];

  var WORD_BOUNDARY_KW = { "git": 1, "gall": 1, "cns": 1, "hsg": 1, "hcc": 1 };

  function specKeywordHit(hay, keyword) {
    var kw = String(keyword || "").toLowerCase();
    if (!kw) return false;
    if (!WORD_BOUNDARY_KW[kw]) return hay.indexOf(kw) !== -1;
    var escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("(^|[^a-z0-9])" + escaped + "($|[^a-z0-9])").test(hay);
  }

  function textHasSpec(text, spec) {
    var hay = String(text || "").toLowerCase();
    for (var i = 0; i < SPEC_RULES.length; i++) {
      if (SPEC_RULES[i].spec !== spec) continue;
      var kws = SPEC_RULES[i].kw;
      for (var j = 0; j < kws.length; j++) {
        if (specKeywordHit(hay, kws[j])) return true;
      }
      return false;
    }
    return false;
  }

  function globalLectureHit(r, q, year, spec, dq) {
    if (!matchYear(r.date, year)) return false;
    if (spec) {
      var subs = String(r.subspecialty || "").split(" | ").map(function (s) { return s.trim(); });
      if (subs.indexOf(spec) === -1) return false;
    }
    if (dq) return matchDate(r.date, dq);
    return matchText([r.title, r.speaker, r.subspecialty, r.importantNote].join(" "), q);
  }

  function globalFileHit(g, q, year, spec, dq) {
    if (!matchYear(g.lectureDate, year)) return false;
    var lm = g.linkMatch || {};
    if (spec && !textHasSpec([g.filename, lm.title, lm.speaker].join(" "), spec)) return false;
    if (dq) return matchDate(g.lectureDate, dq);
    return matchText([g.filename, lm.title, lm.speaker].join(" "), q);
  }

  function globalChannelHit(item, q, year, spec, dq) {
    if (!matchYear(item.date, year)) return false;
    if (spec && !textHasSpec([item.title_en, item.title_ar].filter(Boolean).join(" "), spec)) return false;
    if (dq) return matchDate(item.date, dq);
    return matchText([item.title_en, item.title_ar].filter(Boolean).join(" "), q);
  }

  function globalCourseHit(entry, q, year, spec, dq) {
    if (year && String(entry.year) !== year) return false;
    if (spec && (entry.subspecialties || []).indexOf(spec) === -1) return false;
    if (dq) return matchDate(entry.date, dq);
    return matchText(courseHay(entry), q);
  }

  function globalRow(kind, title, sub, date, chips, extraClass) {
    var row = document.createElement("article");
    row.className = "lecture-row" + (extraClass ? " " + extraClass : "");

    var d = toUTC(date);
    var dateEl = document.createElement(d ? "time" : "div");
    dateEl.className = "row-date" + (d ? "" : " is-empty");
    if (d) dateEl.dateTime = d.toISOString().slice(0, 10);
    dateEl.appendChild(text("b", null, d ? String(d.getUTCDate()).padStart(2, "0") : "\u2014"));
    dateEl.appendChild(text("span", null, d ? MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear() : ""));

    var main = text("div", "row-main");
    main.appendChild(text("h3", "row-title", title));
    if (sub) main.appendChild(text("p", "row-sub", sub));
    main.appendChild(text("p", "row-meta", kind));

    var links = text("div", "row-links");
    if (chips) links.appendChild(chips);

    row.appendChild(dateEl);
    row.appendChild(main);
    row.appendChild(links);
    return row;
  }

  function globalGroupHeading(name, count) {
    var h = text("h4", "global-group");
    h.appendChild(document.createTextNode(name));
    h.appendChild(text("span", "global-group-count", " " + count));
    return h;
  }

  function renderGlobal() {
    var q = by("gq").value.trim().toLowerCase();
    var type = by("gtype").value;
    var year = by("gyear").value;
    var spec = by("gspec").value;
    var dq = parseDateQuery(q);

    var list = by("global-body");
    list.replaceChildren();
    if (!q && !type && !year && !spec) {
      list.appendChild(emptyState("Search across the whole library", "Type above to search lectures, MEGA files, YouTube videos, and interactive course sessions at once, filter by specialty, or search a date like 21-12-2024."));
      by("global-count").textContent = lectureTotal + " lectures & videos";
      by("greset").hidden = true;
      return;
    }

    var frag = document.createDocumentFragment();
    var total = 0;

    if (!type || type === "lectures") {
      var lectures = displayRecords.filter(function (r) { return globalLectureHit(r, q, year, spec, dq); })
        .sort(newestFirst);
      if (lectures.length) {
        frag.appendChild(globalGroupHeading("Lecture catalog", lectures.length));
        var lf = document.createDocumentFragment();
        lectures.forEach(function (r) { lf.appendChild(lectureRow(r)); });
        frag.appendChild(lf);
        total += lectures.length;
      }
    }

    if (!type || type === "files") {
      var groups = new Map();
      videos.forEach(function (v) {
        if (!v.filename) return;
        if (!groups.has(v.filename)) {
          groups.set(v.filename, { filename: v.filename, lectureDate: "", duration: "", linkMatch: null });
        }
        var g = groups.get(v.filename);
        if (v.lectureDate && !g.lectureDate) g.lectureDate = v.lectureDate;
        if (v.screenshotDuration && !g.duration) g.duration = v.screenshotDuration;
        if (hasDirect(v.linkMatch) && !hasDirect(g.linkMatch)) g.linkMatch = v.linkMatch;
      });
      var files = Array.from(groups.values())
        .filter(function (g) { return hasDirect(g.linkMatch) && globalFileHit(g, q, year, spec, dq); })
        .map(function (g) { return Object.assign({}, g, { num: fileNumber(g.filename) }); })
        .sort(function (a, b) {
          if (a.num !== null && b.num === null) return -1;
          if (a.num === null && b.num !== null) return 1;
          if (a.num !== null && a.num !== b.num) return a.num - b.num;
          return String(a.filename).localeCompare(String(b.filename), undefined, { numeric: true, sensitivity: "base" });
        });
      if (files.length) {
        frag.appendChild(globalGroupHeading("MEGA order files", files.length));
        var ff = document.createDocumentFragment();
        files.forEach(function (g) { ff.appendChild(fileCard(g)); });
        frag.appendChild(ff);
        total += files.length;
      }
    }

    if (!type || type === "videos") {
      var ch = channelItems.filter(function (item) { return globalChannelHit(item, q, year, spec, dq); })
        .slice().sort(newestFirst);
      if (ch.length) {
        frag.appendChild(globalGroupHeading("YouTube channel videos", ch.length));
        var cf = document.createDocumentFragment();
        ch.forEach(function (item) { cf.appendChild(channelRow(item)); });
        frag.appendChild(cf);
        total += ch.length;
      }
    }

    if (!type || type === "videos") {
      var bh = [];
      benhaPlaylists.forEach(function (pl) {
        pl.videos.forEach(function (v) {
          if (globalChannelHit(v, q, year, spec, dq)) bh.push({ pl: pl.name, v: v });
        });
      });
      bh.sort(function (a, b) { return newestFirst(a.v, b.v); });
      if (bh.length) {
        frag.appendChild(globalGroupHeading("Benha University playlists", bh.length));
        var bf = document.createDocumentFragment();
        bh.forEach(function (hit) {
          var row = channelRow(hit.v);
          var sub = row.querySelector(".row-sub");
          var meta = row.querySelector(".row-meta");
          if (!meta) {
            meta = text("p", "row-meta", hit.pl);
            row.querySelector(".row-main").appendChild(meta);
          } else {
            meta.textContent = hit.pl;
          }
          bf.appendChild(row);
        });
        frag.appendChild(bf);
        total += bh.length;
      }
    }

    if (!type || type === "course") {
      var cs = courseSorted(courseSessions.filter(function (e) {
        return globalCourseHit(e, q, year, spec, dq);
      }));
      if (cs.length) {
        frag.appendChild(globalGroupHeading("Radiology Interactive Course 2022-2023", cs.length));
        var cof = document.createDocumentFragment();
        cs.forEach(function (e) { cof.appendChild(courseRow(e)); });
        frag.appendChild(cof);
        total += cs.length;
      }
    }

    if (!total) {
      frag.appendChild(emptyState("No matches anywhere in the library", "Try a different term, or search in Arabic."));
    }
    list.appendChild(frag);

    by("global-count").textContent = total + " result" + (total === 1 ? "" : "s") + " across the library";
    by("greset").hidden = !(q || type || year || spec);
  }

  function initGlobal() {
    var years = Array.from(new Set(
      displayRecords.map(function (r) {
        var d = toUTC(r.date);
        return d ? d.getUTCFullYear() : null;
      }).filter(Boolean).concat(
        channelItems.map(function (item) {
          var d = toUTC(item.date);
          return d ? d.getUTCFullYear() : null;
        }).filter(Boolean)
      ).concat(
        benhaPlaylists.reduce(function (all, p) {
          return all.concat((p.videos || []).map(function (v) {
            var d = toUTC(v.date);
            return d ? d.getUTCFullYear() : null;
          }));
        }, []).filter(Boolean)
      ).concat(
        courseSessions.map(function (e) { return Number(e.year) || null; }).filter(Boolean)
      )
    )).sort(function (a, b) { return b - a; });
    addOptions(by("gyear"), years);

    var specs = Array.from(new Set(displayRecords.reduce(function (all, r) {
      return all.concat(String(r.subspecialty || "").split(" | ").map(function (s) { return s.trim(); }).filter(Boolean));
    }, []).concat(courseSessions.reduce(function (all, e) {
      return all.concat(e.subspecialties || []);
    }, [])))).sort(function (a, b) { return a.localeCompare(b); });
    addOptions(by("gspec"), specs);

    ["gq", "gtype", "gspec", "gyear"].forEach(function (id) {
      by(id).addEventListener("input", renderGlobal);
    });
    by("greset").addEventListener("click", function () {
      by("gq").value = "";
      by("gtype").value = "";
      by("gspec").value = "";
      by("gyear").value = "";
      renderGlobal();
      by("gq").focus();
    });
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
    if (item.duration) {
      main.appendChild(text("p", "row-meta", "\u23f1 Duration: " + item.duration));
    }

    var links = text("div", "row-links");
    if (item.url && String(item.url).indexOf("http") === 0) {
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

  function playlistCard(pl, index, open) {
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
    btn.appendChild(text("span", "playlist-meta", pl.count + (pl.count === 1 ? " video" : " videos")));
    btn.insertAdjacentHTML("beforeend", '<svg class="playlist-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');

    btn.addEventListener("click", function () {
      var openNow = card.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", openNow ? "true" : "false");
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

  function renderBenha() {
    var q = by("bq").value.trim().toLowerCase();
    var list = by("benha-body");
    list.replaceChildren();

    var frag = document.createDocumentFragment();
    var matched = 0;
    benhaPlaylists.forEach(function (pl, i) {
      var plMatch = matchText(pl.name, q);
      var videos = pl.videos.filter(function (v) {
        return matchText([v.title_en, v.title_ar].filter(Boolean).join(" "), q);
      });
      if (!q || plMatch || videos.length) {
        var shown = plMatch ? pl.videos : videos;
        var card = playlistCard(Object.assign({}, pl, { videos: shown, count: shown.length }), i, false);
        frag.appendChild(card);
        matched += shown.length;
      }
    });

    if (!matched && q) {
      frag.appendChild(emptyState("No playlists or videos match.", "Try a different term, or search in Arabic."));
    }
    list.appendChild(frag);

    by("benha-count").textContent = q
      ? matched + " matching videos"
      : benhaPlaylists.length + " playlists \u00b7 " +
        benhaPlaylists.reduce(function (n, p) { return n + p.count; }, 0) + " videos";
    by("breset").hidden = !q;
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
  by("snq").addEventListener("input", renderMegaOrder);

  by("reset-filters").addEventListener("click", function () {
    by("q").value = "";
    by("year").value = "";
    by("specialty").value = "";
    by("speaker").value = "";
    by("sort").value = "date-desc";
    renderCatalog();
    by("q").focus();
  });

  by("bq").addEventListener("input", renderBenha);
  by("breset").addEventListener("click", function () {
    by("bq").value = "";
    renderBenha();
    by("bq").focus();
  });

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
  renderMegaOrder();
  initChannel();
  renderChannel();
  initCourse();
  initGlobal();
  renderGlobal();
  renderBenha();
  initCollapsible();
  window.addEventListener("hashchange", expandHashSection);
  expandHashSection();
  initTheme();
})();