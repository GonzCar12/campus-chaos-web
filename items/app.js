// Campus Chaos item site: items.json (built from the game's catalogue) and pics/<id>.webp.
"use strict";
(function () {
  const PAGE = 96;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const state = { items: [], shown: [], drawn: 0, slot: "", open: null };

  // Slots in the order a player thinks of them (anything else follows, by size).
  const SLOT_ORDER = ["Melee weapons", "Guns", "Throwables", "Bombs", "Launchers", "Helmets", "Masks", "Chest plates", "Shoulders",
    "Elbows", "Forearms", "Gloves", "Thighs", "Shins", "Shoes", "Full suits", "Outfits", "Bags & wings", "Jetpacks", "Vehicles",
    "Pets", "Furniture", "Houses", "Food & healing", "Energy", "Boosts", "Crafts", "Ammo", "Tokens", "Money", "Clan", "Other"];

  fetch("items.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((doc) => {
    state.items = doc.items;
    buildFilters();
    readHash();
    apply();
  }).catch(() => { $("count").textContent = "The item list couldn't load. Refresh the page to try again."; });

  function buildFilters() {
    const counts = {};
    for (const i of state.items) counts[i.k] = (counts[i.k] || 0) + 1;
    const kinds = Object.keys(counts).sort((a, b) => {
      const ia = SLOT_ORDER.indexOf(a), ib = SLOT_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || counts[b] - counts[a];
    });
    $("slots").innerHTML = `<button type="button" class="slot" data-k="" aria-pressed="true">All <small>${fmt(state.items.length)}</small></button>`
      + kinds.map((k) => `<button type="button" class="slot" data-k="${esc(k)}" aria-pressed="false">${esc(k)} <small>${fmt(counts[k])}</small></button>`).join("");
    const holidays = [...new Set(state.items.map((i) => i.e).filter(Boolean))].sort();
    $("holiday").insertAdjacentHTML("beforeend", holidays.map((h) => `<option>${esc(h)}</option>`).join(""));
    const years = [...new Set(state.items.map((i) => i.y).filter(Boolean))].sort((a, b) => b - a);
    $("year").insertAdjacentHTML("beforeend", years.map((y) => `<option>${y}</option>`).join(""));

    $("slots").addEventListener("click", (e) => {
      const b = e.target.closest(".slot");
      if (!b) return;
      state.slot = b.dataset.k;
      apply();
    });
    let t = 0;
    $("q").addEventListener("input", () => { clearTimeout(t); t = setTimeout(apply, 120); });
    for (const id of ["holiday", "year", "lmin", "lmax"]) $(id).addEventListener("input", apply);
    $("clear").addEventListener("click", () => {
      state.slot = ""; $("q").value = ""; $("holiday").value = ""; $("year").value = ""; $("lmin").value = ""; $("lmax").value = "";
      apply();
    });
    $("grid").addEventListener("click", (e) => { const b = e.target.closest(".tile"); if (b) openItem(b.dataset.id, true); });
    $("close").addEventListener("click", () => closeItem(true));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.open) closeItem(true); });
    $("copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); $("copy").textContent = "Link copied"; }
      catch (err) { $("copy").textContent = "Copy the address bar to share"; }
      setTimeout(() => { $("copy").textContent = "Copy link to this item"; }, 2000);
    });
    window.addEventListener("hashchange", () => { readHash(); });
    new IntersectionObserver((entries) => { if (entries.some((x) => x.isIntersecting)) drawMore(); }, { rootMargin: "800px" }).observe($("more"));
  }

  function apply() {
    const q = $("q").value.trim().toLowerCase();
    const holiday = $("holiday").value, year = $("year").value;
    const lmin = parseInt($("lmin").value, 10), lmax = parseInt($("lmax").value, 10);
    state.shown = state.items.filter((i) => (!state.slot || i.k === state.slot)
      && (!q || i.n.toLowerCase().includes(q))
      && (!holiday || i.e === holiday) && (!year || String(i.y) === year)
      && (!(lmin > 0) || i.l >= lmin) && (!(lmax > 0) || i.l <= lmax));
    for (const b of document.querySelectorAll(".slot")) b.setAttribute("aria-pressed", String(b.dataset.k === state.slot));
    const filtered = state.slot || q || holiday || year || lmin > 0 || lmax > 0;
    $("clear").hidden = !filtered;
    $("count").innerHTML = filtered
      ? `<b>${fmt(state.shown.length)}</b> of ${fmt(state.items.length)} items`
      : `<b>${fmt(state.items.length)}</b> items in the game`;
    $("empty").hidden = state.shown.length > 0;
    $("grid").innerHTML = "";
    state.drawn = 0;
    drawMore();
  }

  function drawMore() {
    if (state.drawn >= state.shown.length) return;
    const next = state.shown.slice(state.drawn, state.drawn + PAGE);
    state.drawn += next.length;
    $("grid").insertAdjacentHTML("beforeend", next.map((i) => `<li><button type="button" class="tile" data-id="${esc(i.i)}">
      <span class="pic">${i.np ? `<span class="nopic">No picture</span>` : `<img src="pics/${encodeURIComponent(i.i)}.webp" alt="" loading="lazy" decoding="async" width="320" height="320">`}${i.l > 1 ? `<span class="lvl">Lv ${i.l}</span>` : ""}</span>
      <span class="nm">${esc(i.n)}</span><span class="kd">${esc(i.k)}</span></button></li>`).join(""));
  }

  function openItem(id, push) {
    const i = state.items.find((x) => x.i === id);
    if (!i) return;
    state.open = i;
    $("spic").src = i.np ? "" : `pics/${encodeURIComponent(i.i)}.webp`;
    $("spic").alt = i.np ? "" : i.n;
    $("spic").parentElement.hidden = !!i.np;
    $("sname").textContent = i.n;
    $("skind").textContent = i.k;
    const rows = [["Level needed", i.l]];
    if (i.e) rows.push(["Holiday", i.e]);
    if (i.y) rows.push(["Year", i.y]);
    for (const [label, v] of i.s || []) rows.push([label, typeof v === "number" ? fmt(v) : v]);
    rows.push(i.t ? ["Shop price", `${fmt(i.t)} name tags`] : ["Worth", `$${fmt(i.w)}`]);
    if (!i.o && !i.t) rows.push(["Where to get it", "Not sold in shops"]);
    if (i.x) rows.push(["Availability", "Limited"]);
    $("sfacts").innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd${k === "Worth" || k === "Shop price" ? ' class="worth"' : ""}>${esc(v)}</dd>`).join("");
    $("sdesc").textContent = i.d || "";
    $("sdesc").hidden = !i.d;
    $("sheet").hidden = false;
    document.title = `${i.n} · Campus Chaos Items`;
    if (push) history.pushState(null, "", `#item=${encodeURIComponent(i.i)}`);
    $("close").focus({ preventScroll: true });
  }

  function closeItem(push) {
    if (!state.open) return;
    const id = state.open.i;
    state.open = null;
    $("sheet").hidden = true;
    document.title = "Campus Chaos Items";
    if (push) history.pushState(null, "", location.pathname + location.search);
    const tile = document.querySelector(`.tile[data-id="${CSS.escape(id)}"]`);
    if (tile) tile.focus({ preventScroll: true });
  }

  function readHash() {
    const m = location.hash.match(/^#item=(.+)$/);
    if (m) openItem(decodeURIComponent(m[1]), false);
    else closeItem(false);
  }
})();
