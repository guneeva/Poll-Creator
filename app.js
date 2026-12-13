"use strict";
/* =====================================================================
   TIEBREAK — JavaScript (addım-addım izah üçün 9 hissəyə bölünüb)
   1. Məlumat və yaddaş   2. Köməkçi funksiyalar   3. Nəticələrin hesablanması
   4. Səhifələr (HTML qaytaran funksiyalar)   5. Router   6. Hadisələr
   7. Səsvermə axını   8. Moderasiya və idarəetmə   9. Başlanğıc
   ===================================================================== */

/* ---------- 1. MƏLUMAT VƏ YADDAŞ ----------
   Bütün sorğular bir "data" obyektində saxlanır və localStorage-ə yazılır,
   buna görə səhifəni yeniləyəndə heç nə itmir. Serverimiz yoxdur. */
const KEY = "tiebreak-v1";
const FACES = ["Mango", "Pepper", "Olive", "Biscuit", "Juniper", "Waffle"];
const TINTS = ["f8c9b9", "cbe2d8", "f6e0a4", "e3d2f2"];
let data;                 // { polls: [...] }
let draft = newDraft();   // səs verən şəxsin yarımçıq formu
let fresh = null;         // yeni yaradılmış sorğunun id-si (paylaşma addımı üçün)
let done = null;          // səs verdikdən sonrakı "təşəkkür" vəziyyəti

function newDraft() { return { name: "", seed: FACES[0], tint: TINTS[0], sel: [] }; }

// Nümunə məlumat: bütün vaxtlar "indi"yə nisbətən hesablanır ki, açıq sorğular həqiqətən açıq olsun
function sample() {
  const now = Date.now(), H = 36e5;
  const T = { Priya: "f8c9b9", Lena: "e3d2f2", Ada: "f6e0a4", Jonah: "cbe2d8", Kai: "e3d2f2", Marcus: "f6e0a4", Noor: "f8c9b9", Bo: "f8c9b9", Elif: "cbe2d8", Sam: "f6e0a4", Theo: "cbe2d8" };
  const who = x => ({ name: x, seed: x, tint: T[x] });
  const opt = (id, label, by, status = "approved") => ({ id, label, status, by: by ? who(by) : null });
  const votes = list => list.map(([x, o]) => ({ optionId: o, ...who(x) }));
  const poll = (id, title, max, sug, status, hours, options, v) => ({
    id, title, max, type: max > 1 ? "multi" : "single", suggest: sug, status,
    closesAt: now + hours * H, settledAt: status === "settled" ? now + hours * H : null,
    options, votes: votes(v)
  });
  return { polls: [
    poll("pizza-night", "Pizza night: what are we ordering?", 1, true, "open", 3,
      [opt("detroit", "Detroit-style from Emmy's", "Priya"), opt("pepperoni", "Pepperoni from Slice House"), opt("veggie", "Veggie supreme from Nino's", "Jonah"), opt("margherita", "Margherita from Lupa"), opt("salads", "Just order salads", "Sam", "pending")],
      [["Priya", "detroit"], ["Lena", "pepperoni"], ["Ada", "detroit"], ["Jonah", "veggie"], ["Kai", "detroit"], ["Marcus", "pepperoni"], ["Noor", "detroit"], ["Bo", "margherita"], ["Elif", "pepperoni"], ["Sam", "veggie"], ["Theo", "detroit"]]),
    poll("film-club", "Friday film club: what are we watching?", 1, true, "open", 26,
      [opt("jaws", "Jaws"), opt("heat", "Heat"), opt("eeaao", "Everything Everywhere All at Once")],
      [["Priya", "jaws"], ["Ada", "heat"], ["Jonah", "eeaao"], ["Kai", "jaws"], ["Noor", "heat"], ["Lena", "eeaao"], ["Theo", "jaws"]]),
    poll("meal-out", "Meal out: which date works?", 1, false, "settled", -30,
      [opt("thu", "Thursday 24 September"), opt("fri", "Friday 2 October"), opt("sat", "Saturday 10 October")],
      [["Priya", "thu"], ["Kai", "fri"], ["Jonah", "thu"], ["Ada", "sat"], ["Lena", "fri"], ["Noor", "thu"], ["Theo", "sat"], ["Bo", "fri"], ["Elif", "thu"]]),
    poll("brunch", "Birthday brunch: where are we booking?", 2, true, "open", 40,
      [opt("marlowe", "The Marlowe"), opt("francas", "Franca's on the corner"), opt("park", "That new place by the park")], [])
  ] };
}
function load() { data = JSON.parse(localStorage.getItem(KEY) || "null") || sample(); settleDue(); }
function save() { localStorage.setItem(KEY, JSON.stringify(data)); }

// Dövlət maşını: vaxtı bitən açıq sorğu avtomatik "settled" olur (oxuyanda yoxlanılır)
function settleDue() {
  let changed = false;
  data.polls.forEach(p => {
    if (p.status === "open" && p.closesAt <= Date.now()) { p.status = "settled"; p.settledAt = p.closesAt; changed = true; }
  });
  return changed;
}

/* ---------- 2. KÖMƏKÇİ FUNKSİYALAR ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); // XSS-dən qorunma
const fmt = t => new Date(t).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
const avUrl = a => `https://api.dicebear.com/9.x/micah/svg?seed=${encodeURIComponent(a.seed)}&backgroundColor=${a.tint}`;
// Şəkil yüklənməsə onerror src-ni silir və arxa fon rəngi "rəngli dairə" kimi qalır
const av = (a, size = 34) => `<img class="av" width="${size}" height="${size}" alt="" src="${avUrl(a)}" style="background:#${a.tint}" onerror="this.removeAttribute('src')">`;
const cur = () => data.polls.find(p => p.id === location.hash.split("/")[2]);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const names = arr => { const u = [...new Set(arr)]; return u.length > 3 ? `${u.slice(0, 3).join(", ")} + ${u.length - 3} more` : u.join(", "); };
function say(msg) { const l = $("#live"); l.textContent = ""; setTimeout(() => (l.textContent = msg), 50); } // ekran oxuyucu üçün tək "polite" region
function toast(html, ms = 10000) { const t = $("#toast"); t.innerHTML = html; clearTimeout(toast.t); toast.t = setTimeout(() => (t.innerHTML = ""), ms); }

/* ---------- 3. NƏTİCƏLƏRİN HESABLANMASI ----------
   Say heç yerdə saxlanmır: həmişə votes massivindən hesablanır, beləliklə uyğunsuzluq olmur. */
function stats(p) {
  const rows = p.options.filter(o => o.status === "approved")
    .map(o => ({ o, n: p.votes.filter(v => v.optionId === o.id).length }))
    .sort((a, b) => b.n - a.n);
  const voters = new Set(p.votes.map(v => v.name.toLowerCase())).size;
  const top = rows.length ? rows[0].n : 0;
  const leaders = rows.filter(r => r.n === top && top > 0);
  return { rows, voters, top, leaders, tie: leaders.length > 1 };
}
const pct = (n, v) => (v ? Math.round((n / v) * 100) : 0);   // onluq kəsr yoxdur: az səsdə yalançı dəqiqlik olur
const backers = (p, id) => names(p.votes.filter(v => v.optionId === id).map(v => v.name));
function resultText(p) {   // "Copy result" düyməsinin mətni (linkdən fərqli)
  const s = stats(p);
  if (!s.voters) return `${p.title}: no votes.`;
  if (s.tie) return `🤝 ${p.title}\nTied at ${plural(s.top, "vote")} each: ${s.leaders.map(r => r.o.label).join(" and ")}.\nSettled on Tiebreak`;
  const w = s.rows[0];
  return `🏆 ${p.title}\n${w.o.label} won with ${w.n} of ${plural(s.voters, "vote")}.\nBacked by ${backers(p, w.o.id)}.\nSettled on Tiebreak`;
}

/* ---------- 4. SƏHİFƏLƏR: hər biri HTML mətni qaytarır ---------- */
const pill = p => p.status === "open" ? `<span class="pill pill-open"><i class="dot"></i>Voting open</span>` : `<span class="pill pill-done">Settled</span>`;
const when = p => p.status === "open" ? `Closes ${fmt(p.closesAt)}` : `Settled ${fmt(p.settledAt)}`;

function dashPage() {
  const open = data.polls.filter(p => p.status === "open").sort((a, b) => a.closesAt - b.closesAt);
  const closed = data.polls.filter(p => p.status !== "open");
  if (!data.polls.length) return `<section class="narrow"><h1>Your first poll is a minute away</h1><p>Make a poll, paste the link into the group chat, and let the crew vote. They don't need an account.</p><div class="row"><a class="btn btn-main" href="#/new">New poll</a><button class="btn" data-act="sample">Load sample polls</button></div></section>`;
  const row = p => {
    const pend = p.options.filter(o => o.status === "pending").length;
    return `<li><a class="card row-link" href="#/poll/${p.id}"><span>${pill(p)}</span><strong>${esc(p.title)}</strong><span class="meta">${plural(stats(p).voters, "voter")} · ${when(p)}${pend ? ` · ${plural(pend, "suggestion")} waiting` : ""}</span></a></li>`;
  };
  return `<section class="narrow"><h1>My polls</h1>
    ${open.length ? `<h2>Needs your attention</h2><ul class="list feat">${row(open[0])}</ul>` : ""}
    ${open.length > 1 ? `<h2>Also open</h2><ul class="list">${open.slice(1).map(row).join("")}</ul>` : ""}
    ${closed.length ? `<h2>Settled</h2><ul class="list">${closed.map(row).join("")}</ul>` : ""}
    <p class="meta"><button class="btn btn-quiet" data-act="sample">Reset to sample polls</button></p></section>`;
}

function createPage() {
  const inp = () => `<input type="text" name="opt" aria-label="Option" maxlength="60" class="optin">`;
  return `<section class="narrow"><h1>New poll</h1>
  <form data-form="create" novalidate class="card">
    <label class="f" for="ptitle">What are we deciding?</label>
    <input type="text" id="ptitle" name="ptitle" maxlength="90" placeholder="Where do we eat on Friday?">
    <label class="f">Options (2 to 10)</label><div id="opts">${inp()}${inp()}</div>
    <button type="button" class="btn" data-act="addOpt">+ Add option</button>
    <label class="f" for="dur">Voting closes in</label>
    <select id="dur" name="dur"><option value="1">1 hour</option><option value="3">3 hours</option><option value="24" selected>1 day</option><option value="72">3 days</option></select>
    <label class="f" for="max">Each voter picks</label>
    <select id="max" name="max"><option value="1">One option</option><option value="2">Up to 2</option><option value="3">Up to 3</option></select>
    <label class="f"><input type="checkbox" name="sug" checked> Let voters suggest options</label>
    <p class="err" id="err" role="alert"></p>
    <button class="btn btn-main">Create poll</button>
  </form></section>`;
}

// Nəticə bloku: açıq sorğuda lider kartı, bitmişdə "reveal" kartı
function results(p) {
  const s = stats(p), settled = p.status !== "open";
  if (!s.voters) return `<section class="card"><h2>No votes yet</h2><p>The link works. Nobody has voted, so nobody is leading.</p></section>`;
  const lead = s.rows[0], second = s.rows[1] ? s.rows[1].n : 0;
  const gap = s.tie ? `Tied at ${plural(s.top, "vote")} each` : `ahead by ${lead.n - second}`;
  const by = o => o.by ? `<span class="chip">${av(o.by, 22)}Suggested by ${esc(o.by.name)}</span>` : "";
  let top;
  if (settled) {
    top = `<section class="card reveal" aria-labelledby="win"><p class="meta">${s.tie ? "It's a tie" : "And the winner is"}</p>
      <h2 id="win">${s.tie ? s.leaders.map(r => esc(r.o.label)).join(" or ") : esc(lead.o.label)}</h2>
      <p>${s.tie ? `Tied at ${plural(s.top, "vote")} each. Reopen voting to break it.` : `${lead.n} of ${plural(s.voters, "vote")} · ${esc(backers(p, lead.o.id))} backed it.`}</p>
      <button class="btn btn-dark" data-act="copy" data-what="result">Copy result</button></section>`;
  } else {
    // 20-dən çox səs verəndə hər seçici üçün ayrıca "tick" oxunmur, ona görə nisbi zolağa keçirik
    const tally = s.voters <= 20
      ? `<div class="ticks" aria-hidden="true">${Array.from({ length: s.voters }, (_, i) => `<i class="tick${i < lead.n ? " on" : ""}"></i>`).join("")}</div>`
      : `<div class="track" aria-hidden="true"><div class="fill" style="width:${pct(lead.n, s.voters)}%;background:var(--butter)"></div></div>`;
    top = `<section class="card lead"><span class="ribbon">${s.tie ? "Tied" : "In the lead"}</span>
      <h2>${esc(lead.o.label)}</h2>${by(lead.o)}
      <div class="lead-foot"><span class="big">${pct(lead.n, s.voters)}<small>%</small></span><span class="chip">${lead.n} of ${plural(s.voters, "vote")} · ${gap}</span></div>${tally}</section>`;
  }
  const pack = (settled ? s.rows : s.rows.slice(1)).map(r => {
    const tied = r.n && s.rows.filter(x => x.n === r.n).length > 1 ? " · tied" : "";
    return `<li><strong>${esc(r.o.label)}</strong><div class="track" aria-hidden="true"><div class="fill" style="width:${pct(r.n, lead.n)}%"></div></div>
      <span class="num">${pct(r.n, s.voters)}% <small>${plural(r.n, "vote")}${tied}</small></span>
      ${r.o.by ? `<span class="meta backers">${av(r.o.by, 20)} Suggested by ${esc(r.o.by.name)}</span>` : ""}
      ${settled && r.n ? `<span class="meta backers">Backed by ${esc(backers(p, r.o.id))}</span>` : ""}</li>`;
  }).join("");
  const mood = s.tie ? "dead level" : lead.n - second <= 1 ? "still anyone's game" : "a favourite is forming";
  return `${top}<ul class="card pack list" aria-label="Results">${pack}</ul>
    ${settled ? "" : `<p><strong>${plural(s.voters, "vote")} in</strong> — ${mood}</p>`}`;
}

function pollPage(p) {
  const pend = p.options.filter(o => o.status === "pending");
  const url = location.href.split("#")[0] + "#/vote/" + p.id;
  const s = stats(p);
  const share = fresh === p.id ? `<section class="card"><h2>Your poll is live</h2><p>Paste this link into the group chat. Nobody needs an account.</p></section>` : "";
  const sugs = pend.length ? `<section class="card" aria-labelledby="pend-h"><h2 id="pend-h" tabindex="-1">${plural(pend.length, "suggestion")} waiting</h2>
    ${pend.map(o => `<div class="sug">${av(o.by, 44)}<div><strong>${esc(o.by.name)} suggested: “${esc(o.label)}”</strong><br><span class="meta">Approve it and it joins with 0 votes. Your call, house rules.</span></div>
    <button class="btn btn-teal" data-act="approve" data-id="${o.id}">Add it</button><button class="btn btn-quiet" data-act="decline" data-id="${o.id}">Not this time</button></div>`).join("")}</section>` : "";
  const ctl = `<div class="controls"><span class="meta">Anyone with the link can vote:</span><code>${esc(url)}</code>
    ${p.status === "open" ? `<button class="btn" data-act="end">End voting</button>` : `<button class="btn" data-act="reopen">Reopen voting</button>`}
    <button class="btn btn-dark" data-act="copy" data-what="link">Copy link</button></div>
    ${p.status === "open" ? `<p class="meta">Ending early isn't final: you can reopen voting later. <a href="#/vote/${p.id}">Vote on this phone</a></p>` : ""}`;
  return `<section class="narrow">${pill(p)}<span class="pill pill-done">${when(p)}</span><h1>${esc(p.title)}</h1>
    <p class="crew">${s.rows.length ? names2(p) : ""}<strong>${plural(s.voters, "voter")}</strong></p>
    ${share}${results(p)}${sugs}${ctl}</section>`;
}
const names2 = p => [...new Map(p.votes.map(v => [v.name, v])).values()].slice(0, 4).map(v => av(v, 34)).join("") + " ";

function votePage(p) {
  if (done && done.id === p.id) return thanksPage(p);
  if (p.status !== "open") return `<section class="narrow">${pill(p)}<h1>${esc(p.title)}</h1><p><strong>Voting has closed.</strong> Here's how it ended.</p>${results(p)}<a class="btn" href="#/">Back to polls</a></section>`;
  const multi = p.max > 1;
  const opts = p.options.filter(o => o.status === "approved").map(o => `<label class="opt"><input type="${multi ? "checkbox" : "radio"}" name="opt" value="${o.id}"${draft.sel.includes(o.id) ? " checked" : ""}><span class="box" aria-hidden="true"></span><span>${esc(o.label)}${o.by ? `<br><small class="meta">Suggested by ${esc(o.by.name)}</small>` : ""}</span></label>`).join("");
  const faces = FACES.map(f => `<label class="face"><input type="radio" name="face" value="${f}"${draft.seed === f ? " checked" : ""} aria-label="Face ${f}"><img class="av" width="48" height="48" alt="" src="${avUrl({ seed: f, tint: draft.tint })}"></label>`).join("");
  const tints = TINTS.map(t => `<label class="tint"><input type="radio" name="tint" value="${t}"${draft.tint === t ? " checked" : ""} aria-label="Background ${t}"><span style="background:#${t}"></span></label>`).join("");
  return `<section class="narrow">${pill(p)}<span class="pill pill-done">${when(p)}</span><h1>${esc(p.title)}</h1>
  <form id="voteForm" data-form="vote" novalidate>
    <div class="card"><label class="f" for="vname" style="margin-top:0">Your name</label>
      <input type="text" id="vname" name="vname" maxlength="20" autocomplete="off" value="${esc(draft.name)}" required>
      <div class="row"><img id="prev" class="av" width="64" height="64" alt="Your avatar" src="${avUrl(draft)}" style="background:#${draft.tint}"><div><div class="picker" role="radiogroup" aria-label="Pick a face">${faces}</div><div class="picker" role="radiogroup" aria-label="Pick a background">${tints}</div></div></div></div>
    <fieldset class="card"><legend>${multi ? `Pick up to ${p.max}` : "Pick one"}</legend>${opts}
      ${p.suggest ? `<button type="button" class="btn" data-act="suggest">Suggest something else</button>` : ""}</fieldset>
    <p class="err" id="err" role="alert"></p>
    <div class="sticky"><button type="button" class="btn btn-main" id="cast" data-act="cast" disabled>Cast my vote</button></div>
  </form></section>`;
}

function thanksPage(p) {
  const picks = done.picks.map(id => `<strong>${esc(p.options.find(o => o.id === id).label)}</strong>`).join(" and ");
  return `<section class="narrow center"><div>${av(done, 96)}</div><h1>Vote's in, ${esc(done.name)}.</h1><p>You backed ${picks}. No takebacks.</p>
    <p class="meta">Counts only while voting is open. Who backed what is revealed when it settles.</p>${results(p)}
    <div class="row"><button class="btn btn-main" data-act="again">Next person</button><a class="btn" href="#/poll/${p.id}">Back to poll</a></div></section>`;
}

/* ---------- 5. ROUTER ----------
   URL-in # hissəsi hansı səhifənin göstəriləcəyini bildirir: #/poll/ID, #/vote/ID, #/new */
function render(moveFocus = true) {
  const [, name = "", id] = location.hash.split("/");
  const p = cur();
  let html, title = "My polls";
  if (name === "new") { html = createPage(); title = "New poll"; }
  else if (name === "poll" && p) { html = pollPage(p); title = p.title; }
  else if (name === "vote" && p) { html = votePage(p); title = p.title; }
  else html = dashPage();
  $("#app").innerHTML = html;
  document.title = `${title} · Tiebreak`;
  if (name === "vote" && p && p.status === "open" && !done) syncVote();
  if ($("h1")) $("h1").tabIndex = -1;
  if (moveFocus) ($("#pend-h") && render.focusPend ? $("#pend-h") : $("h1") || $("#app")).focus();
  render.focusPend = false;
}

/* ---------- 6. HADİSƏLƏR: "event delegation" ----------
   Hər düyməyə ayrıca dinləyici qoymuruq; sənədə bir dinləyici qoyub data-act atributuna baxırıq.
   Səhifə yenidən çəkiləndə də işləyir. */
const acts = {
  addOpt() { const n = document.querySelectorAll(".optin").length; if (n < 10) { $("#opts").insertAdjacentHTML("beforeend", `<input type="text" name="opt" aria-label="Option ${n + 1}" maxlength="60" class="optin">`); $("#opts").lastChild.focus(); } },
  sample() { data = sample(); save(); render(false); },
  closeDlg() { $("#dlg").close(); },
  hide() { $("#toast").innerHTML = ""; },
  copy(_, b) {
    const p = cur(), text = b.dataset.what === "link" ? location.href.split("#")[0] + "#/vote/" + p.id : resultText(p);
    navigator.clipboard.writeText(text).then(() => { const m = b.dataset.what === "link" ? "Link copied" : "Result copied"; toast(m, 2500); say(m); });
  },
  end() { const p = cur(); p.status = "settled"; p.settledAt = Date.now(); save(); render(false); say("Voting ended. Poll settled."); },
  async reopen() {
    if (!await ask("Reopen voting?", "This undoes the group's decision. The poll opens again for 24 hours.", "Reopen voting")) return;
    const p = cur(); p.status = "open"; p.settledAt = null; p.closesAt = Date.now() + 24 * 36e5; save(); render(false); say("Voting reopened for 24 hours.");
  },
  approve(id) { const p = cur(), o = p.options.find(x => x.id === id); o.status = "approved"; save(); render.focusPend = true; render(); say(`${o.label} added to the ballot with 0 votes.`); },
  decline(id) {
    const p = cur(), o = p.options.find(x => x.id === id); o.status = "declined"; save(); render.focusPend = true; render();
    toast(`Declined “${esc(o.label)}”. <button class="btn" data-act="undo" data-id="${id}">Undo</button> <button class="btn btn-quiet" data-act="hide" style="color:var(--bright)">Dismiss</button>`);
    say(`${o.label} declined. Undo is available.`);
  },
  undo(id) { cur().options.find(x => x.id === id).status = "pending"; save(); acts.hide(); render(false); say("Suggestion restored."); },
  suggest() {
    const d = $("#dlg"); d.setAttribute("aria-labelledby", "dt");
    d.innerHTML = `<form data-form="suggest" novalidate><h2 id="dt" style="margin-top:0">Suggest something else</h2>
      <label class="f" for="sl">Your idea</label><input type="text" id="sl" name="sl" maxlength="60">
      <p class="meta">The poll's creator decides whether it joins the ballot.</p><p class="err" id="serr" role="alert"></p>
      <div class="row"><button type="button" class="btn" data-act="closeDlg">Cancel</button><button class="btn btn-teal">Send suggestion</button></div></form>`;
    d.showModal();
  },
  async cast() {
    const p = cur(); syncVote();
    if (!draft.name.trim()) return fail("Type your name first.", "#vname");
    if (!draft.sel.length) return fail("Pick an option first.", "[name=opt]");
    const labels = draft.sel.map(id => p.options.find(o => o.id === id).label).join(" and ");
    if (!await ask("No takebacks", `You're voting for ${labels} as ${draft.name.trim()}. Votes are final.`, "Cast my vote")) return;
    const err = castVote(p, draft);
    if (err) return fail(err, "#vname");
    done = { id: p.id, name: draft.name.trim(), seed: draft.seed, tint: draft.tint, picks: draft.sel };
    draft = newDraft(); render(); say("Your vote is in.");
  },
  again() { done = null; render(); }
};
const forms = {
  create: createPoll,
  vote() { acts.cast(); },
  suggest(f) {
    const label = f.elements.sl.value.trim();
    if (!label) { $("#serr").textContent = "Write your idea first."; return f.elements.sl.focus(); }
    const p = cur(), who = draft.name.trim() || "Someone";
    p.options.push({ id: "s" + Date.now().toString(36), label, status: "pending", by: { name: who, seed: draft.seed, tint: draft.tint } });
    save(); $("#dlg").close(); say("Suggestion sent. The creator will decide."); toast("Suggestion sent", 2500);
  }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b) acts[b.dataset.act]?.(b.dataset.id, b); });
document.addEventListener("submit", e => { const h = forms[e.target.dataset.form]; if (h) { e.preventDefault(); h(e.target); } });
document.addEventListener("input", e => { if (e.target.closest("#voteForm")) syncVote(e); });
window.addEventListener("hashchange", () => { if (!location.hash.includes("/vote/")) done = null; if (!location.hash.includes("/poll/")) fresh = null; render(); });
// "Canlı" yeniləmə: başqa tabda səs veriləndə localStorage dəyişir və bu tab özünü yeniləyir
window.addEventListener("storage", () => { load(); if (!$("dialog[open]") && !location.hash.includes("/vote/")) { render(false); const p = cur(); if (p) say(`${stats(p).voters} voters so far.`); } });

/* ---------- 7. SƏSVERMƏ AXINI ---------- */
function ask(title, text, ok) {   // təsdiq pəncərəsi: Promise qaytarır, await ilə gözləyirik
  return new Promise(res => {
    const d = $("#dlg"); d.setAttribute("aria-labelledby", "dt");
    d.innerHTML = `<form method="dialog"><h2 id="dt" style="margin-top:0">${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn" value="no">Go back</button><button class="btn btn-main" value="yes">${esc(ok)}</button></div></form>`;
    d.returnValue = ""; d.onclose = () => res(d.returnValue === "yes"); d.showModal();
  });
}
function fail(msg, sel) { $("#err").textContent = msg; $(sel).focus(); say(msg); }
function syncVote(ev) {
  const f = $("#voteForm"), p = cur(); if (!f) return;
  const picks = [...f.querySelectorAll("[name=opt]:checked")];
  if (picks.length > p.max) { ev.target.checked = false; return say(`Pick up to ${p.max}.`); }   // maksimumdan artıq seçməyə icazə yoxdur
  draft.name = f.elements.vname.value; draft.seed = f.elements.face.value; draft.tint = f.elements.tint.value; draft.sel = picks.map(i => i.value);
  $("#prev").src = avUrl(draft); $("#prev").style.background = "#" + draft.tint;
  f.querySelectorAll(".face input").forEach(i => (i.nextElementSibling.src = avUrl({ seed: i.value, tint: draft.tint })));
  const b = $("#cast"), n = draft.sel.length;
  b.disabled = !(draft.name.trim() && n);                     // ad + seçim olmadan düymə bağlıdır
  b.textContent = n ? `Cast my vote for ${p.options.find(o => o.id === draft.sel[0]).label}${n > 1 ? ` + ${n - 1} more` : ""}` : "Cast my vote";
  $("#err").textContent = "";
}
// Server qaydaları (burada funksiyada): bağlı sorğuya və təkrar səsə imkan yoxdur
function castVote(p, d) {
  if (p.status !== "open") return "Voting has closed.";
  if (p.votes.some(v => v.name.toLowerCase() === d.name.trim().toLowerCase())) return "That name already voted. Pick another name.";
  if (!d.sel.length || d.sel.length > p.max) return "Invalid selection.";
  d.sel.forEach(id => p.votes.push({ optionId: id, name: d.name.trim(), seed: d.seed, tint: d.tint }));
  save(); return null;
}

/* ---------- 8. SORĞU YARATMAQ ---------- */
function createPoll(f) {
  const title = f.elements.ptitle.value.trim();
  const labels = [...new Set([...f.querySelectorAll("[name=opt]")].map(i => i.value.trim()).filter(Boolean))];
  const msg = !title ? "Give your poll a title." : labels.length < 2 ? "Add at least two different options." : "";
  if (msg) { $("#err").textContent = msg; return (!title ? f.elements.ptitle : f.querySelector("[name=opt]")).focus(); }
  const max = +f.elements.max.value;
  const p = { id: "p" + Date.now().toString(36), title, max, type: max > 1 ? "multi" : "single", suggest: f.elements.sug.checked, status: "open",
    closesAt: Date.now() + f.elements.dur.value * 36e5, settledAt: null, votes: [],
    options: labels.map((l, i) => ({ id: "o" + i, label: l, status: "approved", by: null })) };
  data.polls.unshift(p); save(); fresh = p.id; location.hash = "#/poll/" + p.id;
}

/* ---------- 9. BAŞLANĞIC ---------- */
load(); render(false);
setInterval(() => { if (settleDue()) { save(); render(false); } }, 30000);   // vaxtı bitən sorğunu yoxla