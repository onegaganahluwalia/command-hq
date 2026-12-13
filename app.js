(function () {
"use strict";
var REPO = "onegaganahluwalia/gagan-command-hq";
var API = "https://api.github.com";
var LINKS = {
  sheet: "https://docs.google.com/spreadsheets/d/1DFxTwX4LACUQ8TY-KRKKCG6367-GrbhXRv-W2-4Y74E/edit",
  rhinoTab: "https://docs.google.com/spreadsheets/d/1DFxTwX4LACUQ8TY-KRKKCG6367-GrbhXRv-W2-4Y74E/edit#gid=311795654",
  issues: "https://github.com/" + REPO + "/issues"
};
var KEY = "chq_token";
var app = document.getElementById("app");
var S = { issues: null, loading: false, error: "", rhino: { q: "", owner: "", waiting: false }, all: { q: "", owner: "", waiting: false, mask: true } };

function el(tag, attrs) {
  var n = document.createElement(tag);
  if (attrs) for (var k in attrs) {
    if (k === "class") n.className = attrs[k];
    else if (k === "text") n.textContent = attrs[k];
    else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), attrs[k]);
    else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
  }
  function add(c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(add); return; }
    n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  for (var i = 2; i < arguments.length; i++) add(arguments[i]);
  return n;
}
function token() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
function signOut(msg) { try { localStorage.removeItem(KEY); } catch (e) {} S.issues = null; S.error = msg || ""; location.hash = "#/"; render(); }
function ist(iso) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date(iso)) + " IST";
}
function mask(t) { return t.replace(/last-4\s*\d{4}/gi, "last-4 ••••").replace(/₹\s?[\d,]+/g, "₹•••"); }
function owner(i) { var m = /Accountable role:\s*([^\r\n]+)/i.exec(i.body || ""); return m ? m[1].replace(/[*_]/g, "").trim() : "Not stated"; }
function isRhino(i) { return /rhino/i.test((i.title || "") + " " + (i.body || "")); }
function isWaiting(i) { return /waiting on (owner|gagan)|owner decides|owner approval required|owner picks|Waiting on owner/i.test(i.body || ""); }

async function gh(path, opts) {
  opts = opts || {};
  var r = await fetch(API + path, {
    method: opts.method || "GET",
    headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token(), "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  if (r.status === 401) { signOut("GitHub rejected the key (expired or wrong). Sign in again."); throw new Error("401"); }
  if (!r.ok) {
    var t = ""; try { t = (await r.json()).message || ""; } catch (e) {}
    throw new Error("GitHub " + r.status + (t ? ": " + t : "") + (r.status === 403 || r.status === 404 ? " (check the key's repository access and Issues permission)" : ""));
  }
  return r.json();
}
async function loadIssues(force) {
  if (S.issues && !force) return;
  S.loading = true; S.error = ""; render();
  try {
    var all = [], page = 1;
    while (page < 6) {
      var b = await gh("/repos/" + REPO + "/issues?state=open&per_page=100&page=" + page);
      all = all.concat(b.filter(function (x) { return !x.pull_request; }));
      if (b.length < 100) break; page++;
    }
    all.sort(function (a, b) { return new Date(b.updated_at) - new Date(a.updated_at); });
    S.issues = all;
  } catch (e) { S.error = e.message; }
  S.loading = false; render();
}

function confirmDlg(title, lines, okLabel) {
  return new Promise(function (res) {
    var ov = el("div", { class: "ov" });
    function done(v) { ov.remove(); res(v); }
    ov.appendChild(el("div", { class: "dlg", role: "dialog" },
      el("h3", { text: title }),
      lines.map(function (l) { return el("p", { text: l }); }),
      el("div", { class: "acts" },
        el("button", { text: "Cancel", onclick: function () { done(false); } }),
        el("button", { class: "pri", text: okLabel || "Confirm", onclick: function () { done(true); } }))));
    document.body.appendChild(ov);
  });
}

function header() {
  var h = location.hash || "#/";
  function a(href, label, on) { return el("a", { href: href, class: on ? "on" : "" }, label); }
  return el("header", { class: "top" }, el("div", { class: "wrap" },
    el("span", { class: "brand", text: "COMMAND HQ" }),
    el("nav", null,
      a("#/", "Home", h === "#/" || h === "#"),
      a("#/rhino", "Rhino", h.indexOf("#/rhino") === 0),
      a("#/all", "All tasks", h.indexOf("#/all") === 0)),
    el("button", { text: "Refresh", onclick: function () { loadIssues(true); } }),
    el("button", { class: "dng", text: "Sign out / forget key", onclick: function () { signOut(""); } })));
}

function loginView() {
  var inp = el("input", { type: "password", placeholder: "github_pat_...", autocomplete: "off", spellcheck: "false" });
  var err = el("div", { class: "err", text: S.error });
  async function go() {
    var v = inp.value.trim(); if (!v) return;
    localStorage.setItem(KEY, v); S.error = ""; S.issues = null;
    try { await gh("/repos/" + REPO); location.hash = "#/"; await loadIssues(true); }
    catch (e) { try { localStorage.removeItem(KEY); } catch (x) {} err.textContent = e.message; }
  }
  inp.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
  return el("div", { class: "wrap login" },
    el("h1", { text: "Command HQ" }),
    el("p", { class: "sub", text: "Private control page for Gagan. This site holds no business data; everything is read from GitHub with your own key, in your browser only." }),
    el("div", { class: "card" },
      el("h3", { text: "Sign in with a GitHub key" }),
      el("ol", null,
        el("li", null, "GitHub, Settings, Developer settings, Fine-grained tokens, Generate new token."),
        el("li", null, "Resource owner: onegaganahluwalia. Expiry: 30 days."),
        el("li", null, "Repository access: Only select repositories, then choose gagan-command-hq only."),
        el("li", null, "Repository permissions: Issues = Read and write. Metadata = Read (automatic). Nothing else."),
        el("li", null, "Generate, copy the key, paste it below.")),
      inp, el("div", { style: "height:8px" }),
      el("button", { class: "pri", text: "Sign in", onclick: go }), err,
      el("p", { class: "meta", text: "The key is kept only in this browser (localStorage). Use Sign out / forget key to remove it. Never share it." })));
}

function homeView() {
  var n = S.issues ? S.issues.length : null, r = S.issues ? S.issues.filter(isRhino).length : null;
  function ph(name, sub) { return el("div", { class: "card off" }, el("h3", { text: name }), el("div", { class: "meta", text: sub }), el("span", { class: "tag warn", text: "coming next" })); }
  return el("div", { class: "wrap" },
    el("h1", { text: "HQ Home" }),
    el("p", { class: "sub", text: "One entry point. GitHub Issues is the master register; this page is a view and a control surface." }),
    el("div", { class: "grid" },
      el("a", { class: "card", href: "#/rhino" }, el("h3", { text: "Rhino" }), el("div", { class: "meta", text: "Rhino Republic / Rhino Spirits & Beverages Pvt Ltd" }),
        el("span", { class: "tag ok", text: "active" }), r != null && el("span", { class: "tag", text: r + " open" })),
      ph("Dairy farm", "Separate books and views"), ph("Resort", "Separate books and views"),
      ph("Water company", "Separate books and views"), ph("Personal admin", "Private tier; amounts masked"),
      el("a", { class: "card", href: "#/all" }, el("h3", { text: "All tasks" }), el("div", { class: "meta", text: "Every open issue in the master register" }), n != null && el("span", { class: "tag", text: n + " open" }))),
    el("h2", { text: "Quick links" }),
    el("div", { class: "grid" },
      el("a", { class: "card", href: LINKS.sheet, target: "_blank", rel: "noopener" }, el("h3", { text: "Master Control Sheet" }), el("div", { class: "meta", text: "Operational dashboard and register mirror" })),
      el("a", { class: "card", href: LINKS.rhinoTab, target: "_blank", rel: "noopener" }, el("h3", { text: "Rhino Dashboard (Sheet tab)" }), el("div", { class: "meta", text: "v1 static snapshot, 13 Dec 2026" })),
      el("a", { class: "card", href: LINKS.issues, target: "_blank", rel: "noopener" }, el("h3", { text: "GitHub issues" }), el("div", { class: "meta", text: "Canonical register (gagan-command-hq)" }))),
    el("div", { class: "note", text: "Payments, filings, submissions, publishing and external messages are out of scope here and still need Gagan's explicit approval. This app only reads and edits issues." }),
    el("div", { class: "foot", text: "Command HQ web v3. The Rhino website is separate and is not linked from here." }));
}

function listView(kind) {
  var st = S[kind], isRh = kind === "rhino";
  var base = (S.issues || []).filter(function (i) { return isRh ? isRhino(i) : true; });
  var owners = {}; base.forEach(function (i) { var o = owner(i); owners[o] = (owners[o] || 0) + 1; });
  var waiting = base.filter(isWaiting).length;
  var rows = base.filter(function (i) {
    if (st.owner && owner(i) !== st.owner) return false;
    if (st.waiting && !isWaiting(i)) return false;
    if (st.q) { var q = st.q.toLowerCase(); if ((i.title + " #" + i.number + " " + owner(i)).toLowerCase().indexOf(q) < 0) return false; }
    return true;
  });
  var list = el("div", null);
  function draw() {
    list.textContent = "";
    rows.forEach(function (i) {
      var title = (!isRh && st.mask) ? mask(i.title) : i.title;
      list.appendChild(el("div", { class: "row" },
        el("div", { class: "t" }, el("a", { href: "#/issue/" + i.number, text: "#" + i.number }), " " + title),
        el("div", { class: "m" }, "Owner: " + owner(i) + " · Updated " + ist(i.updated_at),
          isWaiting(i) ? el("span", { class: "tag warn", text: "Waiting on Gagan" }) : null,
          i.labels.map(function (l) { return el("span", { class: "tag", text: l.name }); }))));
    });
    if (!rows.length) list.appendChild(el("p", { class: "sub", text: "Nothing matches." }));
  }
  var q = el("input", { type: "search", placeholder: "Search title, number or owner", value: st.q });
  q.addEventListener("input", function () { st.q = q.value; rows = base.filter(function (i) {
    if (st.owner && owner(i) !== st.owner) return false; if (st.waiting && !isWaiting(i)) return false;
    var s = st.q.toLowerCase(); return !s || (i.title + " #" + i.number + " " + owner(i)).toLowerCase().indexOf(s) >= 0; }); draw(); });
  var sel = el("select", { onchange: function () { st.owner = sel.value; render(); } }, el("option", { value: "", text: "All owners" }),
    Object.keys(owners).sort().map(function (o) { return el("option", { value: o, text: o + " (" + owners[o] + ")", selected: st.owner === o }); }));
  var w = el("input", { type: "checkbox", checked: st.waiting, onchange: function () { st.waiting = w.checked; render(); } });
  var out = el("div", { class: "wrap" },
    el("h1", { text: isRh ? "Rhino" : "All tasks" }),
    el("p", { class: "sub", text: isRh ? "Live open issues from gagan-command-hq whose title or body mentions Rhino. Owner is read from the Accountable role line." : "Every open issue in the master register. Amounts and card digits are masked by default." }),
    el("div", { class: "stats" },
      el("div", { class: "stat" }, el("b", { text: String(base.length) }), el("span", { text: "open" })),
      el("div", { class: "stat" }, el("b", { text: String(waiting) }), el("span", { text: "waiting on Gagan (heuristic)" })),
      el("div", { class: "stat" }, el("b", { text: String(Object.keys(owners).length) }), el("span", { text: "owners" })),
      el("div", { class: "stat" }, el("b", { text: String(rows.length) }), el("span", { text: "shown" }))),
    el("div", { class: "bar" }, q, sel, el("label", { class: "chk" }, w, "Waiting on Gagan"),
      !isRh && el("label", { class: "chk" }, el("input", { type: "checkbox", checked: st.mask, onchange: function (e) { st.mask = e.target.checked; render(); } }), "Mask digits"),
      el("button", { class: "pri", text: "New issue", onclick: function () { newIssueDlg(isRh ? "Rhino" : "HQ system"); } })),
    list);
  draw(); return out;
}

function newIssueDlg(area) {
  var ti = el("input", { type: "text", placeholder: "Short title" });
  var bo = el("textarea", { placeholder: "What needs doing, who is accountable, acceptance criteria. No PAN, passwords or card numbers." });
  var ar = el("select", null, ["Rhino", "Dairy farm", "Resort", "Water company", "Personal admin", "HQ system"].map(function (a) { return el("option", { value: a, text: a, selected: a === area }); }));
  var err = el("div", { class: "err" });
  var ov = el("div", { class: "ov" });
  var dlg = el("div", { class: "dlg" }, el("h3", { text: "New issue" }),
    el("div", { class: "note", text: "Money, filings and external messages are out of scope. Those still need Gagan's explicit approval." }),
    el("label", { text: "Area" }), ar, el("label", { text: "Title" }), ti, el("label", { text: "Details" }), bo, err,
    el("div", { class: "acts" }, el("button", { text: "Cancel", onclick: function () { ov.remove(); } }),
      el("button", { class: "pri", text: "Create", onclick: async function () {
        var t = ti.value.trim(); if (!t) { err.textContent = "Title is required."; return; }
        var ok = await confirmDlg("Create this issue?", ["Area: " + ar.value, "Title: " + t, "It will be created in " + REPO + "."], "Create issue");
        if (!ok) return;
        try {
          var body = "Area: " + ar.value + "\n\n" + bo.value.trim() + "\n\n_Created via Command HQ web app._";
          var c = await gh("/repos/" + REPO + "/issues", { method: "POST", body: { title: t, body: body } });
          ov.remove(); S.issues = null; location.hash = "#/issue/" + c.number; loadIssues(true);
        } catch (e) { err.textContent = e.message; }
      } })));
  ov.appendChild(dlg); document.body.appendChild(ov);
}

async function issueView(num) {
  var box = el("div", { class: "wrap" }, el("p", { class: "sub", text: "Loading #" + num + "..." }));
  app.appendChild(box);
  try {
    var r = await Promise.all([gh("/repos/" + REPO + "/issues/" + num), gh("/repos/" + REPO + "/issues/" + num + "/comments?per_page=100")]);
    var i = r[0], cs = r[1]; box.textContent = "";
    var cm = el("textarea", { placeholder: "Add a comment. No PAN, passwords or card numbers." }), err = el("div", { class: "err" });
    box.appendChild(el("p", null, el("a", { href: "#/rhino", text: "Rhino" }), " · ", el("a", { href: "#/all", text: "All tasks" })));
    box.appendChild(el("h1", { text: "#" + i.number + " " + i.title }));
    box.appendChild(el("div", { class: "m", style: "color:var(--muted)" }, "State: " + i.state + " · Owner: " + owner(i) + " · Updated " + ist(i.updated_at) + " · ", el("a", { href: i.html_url, target: "_blank", rel: "noopener", text: "Open on GitHub" })));
    box.appendChild(el("div", { class: "body", text: i.body || "(no description)" }));
    box.appendChild(el("h2", { text: "Comments (" + cs.length + ")" }));
    cs.forEach(function (c) { box.appendChild(el("div", { class: "cm" }, el("small", { text: ist(c.created_at) }), el("div", { class: "body", text: c.body }))); });
    box.appendChild(el("h2", { text: "Actions" }));
    box.appendChild(el("div", { class: "note", text: "Money, filings and external messages are out of scope. Those still need Gagan's explicit approval." }));
    box.appendChild(cm);
    box.appendChild(el("div", { class: "bar" },
      el("button", { class: "pri", text: "Add comment", onclick: async function () {
        var t = cm.value.trim(); if (!t) { err.textContent = "Write a comment first."; return; }
        if (!(await confirmDlg("Post this comment on #" + i.number + "?", [t.slice(0, 300)], "Post comment"))) return;
        try { await gh("/repos/" + REPO + "/issues/" + i.number + "/comments", { method: "POST", body: { body: t + "\n\n_Posted via Command HQ web app._" } }); S.issues = null; app.textContent = ""; app.appendChild(header()); issueView(i.number); }
        catch (e) { err.textContent = e.message; }
      } }),
      el("button", { class: i.state === "open" ? "dng" : "pri", text: i.state === "open" ? "Close issue" : "Reopen issue", onclick: async function () {
        var to = i.state === "open" ? "closed" : "open";
        if (!(await confirmDlg((to === "closed" ? "Close" : "Reopen") + " #" + i.number + "?", [i.title], to === "closed" ? "Close issue" : "Reopen issue"))) return;
        try { await gh("/repos/" + REPO + "/issues/" + i.number, { method: "PATCH", body: { state: to } }); S.issues = null; app.textContent = ""; app.appendChild(header()); issueView(i.number); }
        catch (e) { err.textContent = e.message; }
      } })));
    box.appendChild(err);
  } catch (e) { box.textContent = ""; box.appendChild(el("p", { class: "err", text: e.message })); }
}

function render() {
  app.textContent = "";
  if (!token()) { app.appendChild(loginView()); return; }
  app.appendChild(header());
  var h = location.hash || "#/";
  if (h.indexOf("#/issue/") === 0) { issueView(parseInt(h.slice(8), 10)); return; }
  if (S.loading) { app.appendChild(el("div", { class: "wrap" }, el("p", { class: "sub", text: "Loading from GitHub..." }))); return; }
  if (S.error) { app.appendChild(el("div", { class: "wrap" }, el("p", { class: "err", text: S.error }), el("button", { text: "Retry", onclick: function () { loadIssues(true); } }))); return; }
  if (!S.issues) { loadIssues(false); return; }
  if (h.indexOf("#/rhino") === 0) app.appendChild(listView("rhino"));
  else if (h.indexOf("#/all") === 0) app.appendChild(listView("all"));
  else app.appendChild(homeView());
}
window.addEventListener("hashchange", render);
render();
})();
