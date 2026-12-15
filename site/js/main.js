/* Nirvana Overseas: site behaviour (quote list, menu, catalogue filters, product gallery/tabs, quote form)
   Progressive enhancement: every page works without JavaScript; scripts only filter, toggle and pre-fill. */

/* Set to a Formspree / Web3Forms (or own backend) URL that accepts JSON POSTs, e.g.
   "https://formspree.io/f/xxxxxxx". While empty, the form opens the visitor's email app instead. */
const FORM_ENDPOINT = "";
const ENQUIRY_EMAIL = "info@nirvanaoverseas.com";

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ICON = {
    plus: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  };

  /* ---------- quote list (stored in this browser only) ---------- */
  const KEY = "nirvana-enquiry";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  let list = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} sync(); };
  const has = id => list.includes(id);
  const toggle = (id, force) => { const on = force ?? !has(id); list = on ? [...new Set([...list, id])] : list.filter(x => x !== id); save(); };

  function sync() {
    $$("[data-quote-count]").forEach(el => { el.textContent = list.length; el.dataset.n = list.length; });
    $$("[data-add]").forEach(b => {
      const on = has(b.dataset.add);
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
      if (b.hasAttribute("data-label")) b.textContent = on ? "Added to quote list ✓" : "Add to quote list";
      else b.innerHTML = on ? ICON.check : ICON.plus;
    });
    renderChips();
  }

  /* ---------- header menu ---------- */
  const mb = $(".menu-btn"), drawer = $("#drawer");
  const setMenu = o => {
    if (o) drawer.style.setProperty("--drawer-top", `${Math.max(0, mb.closest("header").getBoundingClientRect().bottom)}px`);
    drawer.classList.toggle("open", o); mb.setAttribute("aria-expanded", o); if (o) drawer.scrollTop = 0;
  };
  mb && mb.addEventListener("click", () => setMenu(!drawer.classList.contains("open")));
  drawer && drawer.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && drawer?.classList.contains("open")) { setMenu(false); mb.focus(); } });

  /* ---------- reveal on scroll (disabled by CSS for reduced motion) ---------- */
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { rootMargin: "0px 0px -6% 0px" }) : null;
  $$(".reveal").forEach(el => io ? io.observe(el) : el.classList.add("in"));

  /* ---------- global clicks ---------- */
  document.addEventListener("click", e => {
    const add = e.target.closest("[data-add]");
    if (add) { e.preventDefault(); toggle(add.dataset.add); return; }
    const rm = e.target.closest("[data-remove]");
    if (rm) { toggle(rm.dataset.remove, false); return; }
    if (e.target.closest("[data-print]")) { window.print(); }
  });

  /* ---------- product gallery ---------- */
  const g = $("[data-gallery]");
  if (g) {
    const main = $("[data-main]", g), mainImg = $("img", main), kind = $(".kind", main);
    $$(".thumbs button", g).forEach(b => b.addEventListener("click", () => {
      mainImg.src = b.dataset.src; kind.textContent = b.dataset.kind; main.classList.remove("zoom");
      $$(".thumbs button", g).forEach(x => x === b ? x.setAttribute("aria-current", "true") : x.removeAttribute("aria-current"));
    }));
    main.addEventListener("click", () => main.classList.toggle("zoom"));
    main.addEventListener("mousemove", e => {
      if (!main.classList.contains("zoom")) return;
      const r = main.getBoundingClientRect();
      mainImg.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`;
    });
  }

  /* ---------- tabs (all panels visible without JS) ---------- */
  $$("[data-tabs]").forEach(t => {
    const tabs = $$('[role="tab"]', t);
    const show = tab => tabs.forEach(x => {
      const on = x === tab;
      x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
      $("#" + x.getAttribute("aria-controls")).hidden = !on;
    });
    tabs.forEach((x, i) => {
      x.addEventListener("click", () => show(x));
      x.addEventListener("keydown", e => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; show(n); n.focus(); }
      });
    });
    show(tabs[0]);
  });

  /* ---------- catalogue filters ---------- */
  const cat = $("#catalogue");
  if (cat) {
    const cards = $$("#grid .card"), u = new URLSearchParams(location.search);
    const st = { cat: u.get("cat") || "", coll: u.get("c") || "", tech: u.get("tech") || "", color: u.get("color") || "", q: u.get("q") || "" };
    const head = { title: $("#ph-title").textContent, lead: $("#ph-lead").innerHTML };
    $("#f-coll").value = st.coll; $("#f-tech").value = st.tech; $("#f-q").value = st.q;
    if (st.coll || st.tech || st.color || st.q) $("#filters").open = true;

    function render() {
      const q = st.q.trim().toLowerCase();
      let n = 0;
      cards.forEach(c => {
        const ok = (!st.cat || c.dataset.cat === st.cat) && (!st.coll || c.dataset.coll === st.coll)
          && (!st.tech || c.dataset.tech.split("|").includes(st.tech)) && (!st.color || c.dataset.colors.split("|").includes(st.color))
          && (!q || c.dataset.q.includes(q));
        c.hidden = !ok; if (ok) { n++; c.classList.add("in"); }
      });
      $("#count").textContent = `${n} product${n === 1 ? "" : "s"}`;
      $("#empty").hidden = n > 0;
      $("#reset").hidden = !(st.coll || st.tech || st.color || st.q);
      const tab = $(`.cat-tabs [data-cat="${st.cat}"]`) || $('.cat-tabs [data-cat=""]');
      $$(".cat-tabs button").forEach(b => b.setAttribute("aria-pressed", b === tab));
      tab.parentNode.scrollLeft = Math.max(0, tab.offsetLeft - tab.parentNode.offsetLeft - 16);
      $("#ph-title").textContent = st.cat && tab.dataset.title ? tab.dataset.title : head.title;
      $("#ph-lead").innerHTML = st.cat && tab.dataset.lead ? esc(tab.dataset.lead) : head.lead;
      $$(".swatches button").forEach(b => b.setAttribute("aria-pressed", b.dataset.color === st.color));
      const url = new URL(location);
      [["cat", st.cat], ["c", st.coll], ["tech", st.tech], ["color", st.color], ["q", st.q]].forEach(([k, v]) => v ? url.searchParams.set(k, v) : url.searchParams.delete(k));
      history.replaceState(null, "", url);
    }
    $(".cat-tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { st.cat = b.dataset.cat; render(); } });
    $(".swatches").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { st.color = st.color === b.dataset.color ? "" : b.dataset.color; render(); } });
    $("#f-coll").onchange = e => { st.coll = e.target.value; render(); };
    $("#f-tech").onchange = e => { st.tech = e.target.value; render(); };
    $("#f-q").oninput = e => { st.q = e.target.value; render(); };
    $("#reset").onclick = () => { Object.assign(st, { coll: "", tech: "", color: "", q: "" }); $("#f-coll").value = $("#f-tech").value = $("#f-q").value = ""; render(); };
    render();
  }

  /* ---------- quote form ---------- */
  const P = window.PRODUCTS || [];
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  function renderChips() {
    const box = $("[data-quote-chips]"); if (!box) return;
    const items = list.filter(id => byId[id]);
    box.innerHTML = items.length
      ? items.map(id => { const p = byId[id]; return `<span class="chip"><img src="${esc((window.SITE_BASE || "") + p.images[0].sm)}" alt="" width="22" height="22" style="width:22px;height:22px;object-fit:cover;border-radius:50%">${esc(p.ref)} · ${esc(p.name)}<button type="button" data-remove="${esc(id)}" aria-label="Remove ${esc(p.name)}">×</button></span>`; }).join("")
      : '<span class="note">None yet. Add products with “Add to quote list”, or describe what you need below.</span>';
  }

  const form = $("#quote-form");
  if (form) {
    const u = new URLSearchParams(location.search);
    const intent = u.get("intent"), buyer = u.get("buyer"), product = u.get("product");
    if (intent) { const r = $(`input[name=intent][value="${CSS.escape(intent)}"]`, form); if (r) r.checked = true; }
    const bs = $("#f-buyer"), note = $("[data-buyer-note]");
    if (buyer && $(`option[value="${CSS.escape(buyer)}"]`, bs)) bs.value = buyer;
    const showNote = () => { note.textContent = bs.selectedOptions[0]?.dataset.note || ""; };
    bs.onchange = showNote; if (buyer) showNote();
    const ps = $("#f-product");
    if (product && byId[product]) { toggle(product, true); ps.value = byId[product].categorySlug; }
    else if (product && $(`option[value="${CSS.escape(product)}"]`, ps)) ps.value = product;

    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const f = Object.fromEntries(new FormData(form));
      const designs = list.filter(id => byId[id]).map(id => `${byId[id].ref}: ${byId[id].name}${byId[id].size ? " (" + byId[id].size + ")" : ""}`);
      const label = sel => sel.selectedOptions[0]?.textContent.trim() || "";
      const data = {
        intent: f.intent, name: f.name, company: f.company, email: f.email, country: f.country,
        buyer_type: label(bs), product_of_interest: label(ps), estimated_quantity: f.quantity,
        customisation: f.customisation, comments: f.comments, delivery_address: f.address, quote_list: designs.join("; "), page: location.href,
      };
      const status = $("[data-form-status]");
      const done = msg => { status.hidden = false; status.textContent = msg; status.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
      if (FORM_ENDPOINT) {
        try {
          const r = await fetch(FORM_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ ...data, _subject: `Enquiry (${f.intent}): ${f.company}` }) });
          if (!r.ok) throw new Error(r.status);
          form.reset(); list = []; save();
          return done("Thank you. Your enquiry has been sent; we will reply within one working day.");
        } catch { done(`Sorry, the form could not be sent. Please email ${ENQUIRY_EMAIL} or message us on WhatsApp.`); }
        return;
      }
      const body = Object.entries(data).filter(([, v]) => v).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join("\n");
      location.href = `mailto:${ENQUIRY_EMAIL}?subject=${encodeURIComponent(`Enquiry (${f.intent}): ${f.company}`)}&body=${encodeURIComponent(body)}`;
      done(`Your email app should open with the enquiry filled in. If it does not, write to ${ENQUIRY_EMAIL}.`);
    });
  }

  sync();
})();
