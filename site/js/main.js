/* Nirvana Overseas: shared site behaviour (header, cards, modal, enquiry list, contact form) */
(() => {
  const P = window.PRODUCTS || [];
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };

  /* ---------- enquiry list (per-visitor convenience, browser storage) ---------- */
  const KEY = "nirvana-enquiry";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  let list = load().filter(id => byId[id]);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} sync(); };
  const has = id => list.includes(id);
  const toggle = id => { list = has(id) ? list.filter(x => x !== id) : [...list, id]; save(); };

  function sync() {
    $$(".enquiry-pill .count").forEach(el => { el.textContent = list.length; el.dataset.n = list.length; });
    $$("[data-add]").forEach(b => {
      const on = has(b.dataset.add);
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
      if (b.classList.contains("add")) b.innerHTML = on ? ICON.check : ICON.plus;
      else b.innerHTML = (on ? "Added to enquiry " + ICON.check : "Add to enquiry " + ICON.plus);
    });
    const tray = $(".tray");
    if (tray) {
      tray.classList.toggle("show", list.length > 0 && !location.hash.includes("contact"));
      $(".tray .thumbs", tray).innerHTML = list.slice(-4).map(id => `<img src="${byId[id].images[0].sm}" alt="">`).join("");
      $(".tray .n", tray).textContent = `${list.length} design${list.length === 1 ? "" : "s"} selected`;
    }
    const chosen = $(".chosen");
    if (chosen) chosen.innerHTML = list.map(id => {
      const p = byId[id];
      return `<span class="chip"><img src="${p.images[0].sm}" alt="">${esc(p.ref)}<button type="button" aria-label="Remove ${esc(p.name)}" data-remove="${id}">×</button></span>`;
    }).join("");
  }

  /* ---------- cards ---------- */
  window.renderCard = p => {
    const im = p.images[0];
    const lumbar = !im.styled && p.format === "Lumbar";
    return `<article class="card reveal" data-open="${p.id}" tabindex="0" role="button" aria-label="${esc(p.name)}, view details">
      <div class="ph${lumbar ? " lumbar" : ""}">
        <img src="${im.sm}" alt="${esc(p.name)}: ${esc(p.visual)}" loading="lazy" width="${im.w}" height="${im.h}">
        <span class="tag">${esc(p.size || p.format)}</span>
        <button class="add" data-add="${p.id}" aria-label="Add ${esc(p.name)} to enquiry">${ICON.plus}</button>
      </div>
      <div><div class="meta"><h3>${esc(p.name)}</h3><span class="ref">${esc(p.ref)}</span></div></div>
      <div class="sub">${esc(p.collectionName)}</div>
    </article>`;
  };

  /* ---------- modal ---------- */
  function openModal(id) {
    const p = byId[id]; if (!p) return;
    let m = $(".modal");
    if (!m) { m = document.createElement("div"); m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); document.body.append(m); }
    const imgs = p.images;
    m.innerHTML = `<div class="scrim" data-close></div>
      <div class="panel">
        <button class="close" data-close aria-label="Close">${ICON.close}</button>
        <div class="gallery"><img src="${imgs[0].lg}" alt="${esc(p.name)}">
          ${imgs.length > 1 ? `<div class="thumbs">${imgs.map((im, i) => `<button data-img="${i}" aria-pressed="${i === 0}"><img src="${im.sm}" alt=""></button>`).join("")}</div>` : ""}
        </div>
        <div class="info">
          <span class="eyebrow">${esc(p.collectionName)}</span>
          <h2>${esc(p.name)}</h2>
          <p class="lead" style="margin:0">${esc(p.visual.charAt(0).toUpperCase() + p.visual.slice(1))}.</p>
          <dl class="specs">
            <dt>Reference</dt><dd>${esc(p.ref)}</dd>
            <dt>Size</dt><dd>${esc(p.size || "On request")}</dd>
            <dt>Construction</dt><dd>${esc(p.spec || "Composition shared with the sample")}</dd>
            <dt>Customise</dt><dd>Colourways, sizes, fabric base and trims can be adapted to your range.</dd>
          </dl>
          ${p.techniques.length ? `<div class="pill-list">${p.techniques.map(t => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
          <div class="actions">
            <button class="btn btn-dark" data-add="${p.id}"></button>
            <a class="btn btn-ghost" href="index.html#contact" data-enquire="${p.id}">Request sample ${ICON.arrow}</a>
          </div>
          <p class="note">Sold wholesale to retailers, brands and importers. MOQ, FOB pricing and lead times on request.</p>
        </div>
      </div>`;
    m.classList.add("open");
    document.body.style.overflow = "hidden";
    history.replaceState(null, "", "#" + id);
    sync();
    $(".close", m).focus();
    const g = $(".gallery", m);
    g.addEventListener("click", e => {
      const t = e.target.closest("[data-img]");
      if (t) {
        e.stopPropagation();
        $("img", g).src = imgs[+t.dataset.img].lg;
        $$("[data-img]", g).forEach(b => b.setAttribute("aria-pressed", b === t));
        return;
      }
      g.classList.toggle("zoom");
    });
    g.addEventListener("mousemove", e => {
      if (!g.classList.contains("zoom")) return;
      const r = g.getBoundingClientRect();
      $("img", g).style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`;
    });
  }
  function closeModal() {
    const m = $(".modal"); if (!m) return;
    m.classList.remove("open"); m.innerHTML = "";
    document.body.style.overflow = "";
    if (byId[location.hash.slice(1)]) history.replaceState(null, "", location.pathname + location.search);
  }
  window.openProduct = openModal;

  /* ---------- global events ---------- */
  document.addEventListener("click", e => {
    const add = e.target.closest("[data-add]");
    if (add) { e.preventDefault(); e.stopPropagation(); toggle(add.dataset.add); return; }
    const rm = e.target.closest("[data-remove]");
    if (rm) { toggle(rm.dataset.remove); return; }
    const enq = e.target.closest("[data-enquire]");
    if (enq) { if (!has(enq.dataset.enquire)) toggle(enq.dataset.enquire); closeModal(); return; }
    if (e.target.closest("[data-close]")) { closeModal(); return; }
    const card = e.target.closest("[data-open]");
    if (card) openModal(card.dataset.open);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeModal();
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-open]")) { e.preventDefault(); openModal(e.target.dataset.open); }
  });

  /* header */
  const header = $(".site-header");
  const onScroll = () => header && header.classList.toggle("scrolled", scrollY > 10);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const mb = $(".menu-btn"), menu = $(".nav ul");
  mb && mb.addEventListener("click", () => { const o = menu.classList.toggle("open"); mb.setAttribute("aria-expanded", o); });
  menu && menu.addEventListener("click", e => { if (e.target.closest("a")) menu.classList.remove("open"); });

  /* reveal on scroll */
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { rootMargin: "0px 0px -8% 0px" }) : null;
  window.observeReveal = (root = document) => $$(".reveal:not(.in)", root).forEach(el => io ? io.observe(el) : el.classList.add("in"));

  /* contact form → opens the visitor's email client with everything filled in */
  const form = $("form.enquiry");
  form && form.addEventListener("submit", e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const designs = list.map(id => `- ${byId[id].ref}: ${byId[id].name} (${byId[id].size || ""})`).join("\n");
    const body = `Name: ${f.name}\nCompany: ${f.company}\nCountry: ${f.country}\nEmail: ${f.email}\nPhone: ${f.phone || "-"}\nI am a: ${f.type}\n\n${f.message}\n\n${designs ? "Designs of interest:\n" + designs : ""}`;
    location.href = `mailto:info@nirvanaoverseas.com?subject=${encodeURIComponent("Trade enquiry: " + (f.company || f.name))}&body=${encodeURIComponent(body)}`;
  });

  addEventListener("hashchange", sync);
  document.addEventListener("DOMContentLoaded", () => {
    sync(); observeReveal();
    const h = location.hash.slice(1);
    if (byId[h]) openModal(h);
  });
  window.syncEnquiry = sync;
})();
