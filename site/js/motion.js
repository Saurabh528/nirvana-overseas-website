/* Nirvana Overseas: textile-themed motion, layered on top of main.js.
   Home        loom hero: the Harvest Plaid is woven thread by thread, then becomes the photo
   Fabrics     weave studio: pick a pattern and yarns, watch it woven, request it as a sample
   Catalogue   fold to quote: an added product folds like cloth and flies into the quote list
   Capabilities  a thread sews down through the production steps as you scroll
   Contact     the form's seam stitches further as the brief is filled in
   Everywhere  woven labels, stitched underlines, seams between sections, cloth ripple on photos
   Reduced-motion visitors get the finished states without the movement. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const BASE = window.SITE_BASE || "";
  const slow = +new URLSearchParams(location.search).get("slow") || 1;   // ?slow=4 to review motion
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp01 = t => Math.max(0, Math.min(1, t));
  
  /* ================= LOOM ENGINE ================= */
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  const tileCache = new Map();
  function tile(hex, p, dpr, vertical) {
    const key = `${hex}${p}${dpr}${vertical}`;
    if (tileCache.has(key)) return tileCache.get(key);
    const s = Math.round(p * dpr), cv = document.createElement("canvas");
    cv.width = cv.height = s;
    const g = cv.getContext("2d");
    const grad = vertical ? g.createLinearGradient(0, 0, s, 0) : g.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, shade(hex, -.16)); grad.addColorStop(.45, shade(hex, .07)); grad.addColorStop(1, shade(hex, -.2));
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.globalAlpha = .12; g.fillStyle = "#000";                 // fibre lines
    for (let i = 1; i < s; i += Math.max(2, dpr * 2)) vertical ? g.fillRect(0, i, s, dpr * .5) : g.fillRect(i, 0, dpr * .5, s);
    tileCache.set(key, cv);
    return cv;
  }
  const STRUCTURE = {
    plain: (c, r) => (c + r) % 2 === 0,
    twill: (c, r) => (c + r) % 4 < 2,
    herringbone: (c, r) => { const b = 8, x = Math.floor(c / b) % 2 ? b - 1 - (c % b) : c % b; return (x + r) % 4 < 2; },
  };
  const expand = sett => sett.flatMap(([hex, n]) => Array(n).fill(hex));
  const mirror = a => a.concat(a.slice(1, -1).reverse());

  /* weave({base, front, W, H, p, rows, warp, weft, structure, tWarp, tWeave, onWoven, onDone}) → stop() */
  function weave(o) {
    const dpr = Math.min(devicePixelRatio || 1, 2), { W, H, p } = o;
    for (const cv of [o.base, o.front]) { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; }
    const g = o.base.getContext("2d"), f = o.front.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0); f.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = Math.ceil(W / p), rows = o.rows || Math.ceil(H / p);
    const warpAt = c => o.warp[c % o.warp.length], weftAt = r => o.weft[r % o.weft.length];
    const over = STRUCTURE[o.structure] || STRUCTURE.twill;
    const tWarp = o.tWarp * slow, t0w = tWarp * .74, tWeave = o.tWeave * slow;
    const drop = Array.from({ length: cols }, (_, c) => ({ delay: (c / cols) * tWarp * .5 + Math.random() * tWarp * .2, sway: Math.random() - .5 }));
    g.fillStyle = "#e9e1d3"; g.fillRect(0, 0, W, H);
    let row = 0, col = 0, start = 0, raf = 0, wovenFired = false;
    const cell = (r, k) => {
      const c = r % 2 ? cols - 1 - k : k;                       // the shuttle runs back and forth
      g.drawImage(over(c, r) ? tile(weftAt(r), p, dpr, false) : tile(warpAt(c), p, dpr, true), c * p, r * p, p, p);
      return c;
    };
    function frame(now) {
      if (!start) start = now;
      const t = now - start;
      f.clearRect(0, 0, W, H);
      if (t < tWarp * 1.5) {                                      // warp falls from the beam
        for (let c = 0; c < cols; c++) {
          const d = drop[c], k = easeOut(clamp01((t - d.delay) / (tWarp * .68)));
          if (k <= 0) continue;
          g.save(); g.translate(c * p + d.sway * (1 - k) * 4, 0);
          g.fillStyle = g.createPattern(tile(warpAt(c), p, dpr, true), "repeat");
          g.fillRect(0, row * p, p - .6, Math.max(0, k * H - row * p));
          g.restore();
        }
      }
      const target = easeInOut(clamp01((t - t0w) / tWeave)) * rows * cols;   // weft, row by row
      let sx = -1;
      while (row * cols + col < target && row < rows) { sx = cell(row, col); if (++col >= cols) { col = 0; row++; } }
      if (row < rows && t > t0w) {
        const y = row * p;
        f.fillStyle = "rgba(43,34,26,.55)"; f.fillRect(0, y + p + 1, W, 1.5);       // reed
        f.fillStyle = "rgba(255,248,235,.35)"; f.fillRect(0, y + p + 2.5, W, 1);
        if (sx >= 0) {                                                             // shuttle
          const x = sx * p + p / 2;
          f.fillStyle = "#6b4a2b"; f.beginPath(); f.ellipse(x, y + p / 2, 14, 3.4, 0, 0, Math.PI * 2); f.fill();
          f.fillStyle = "rgba(255,230,190,.5)"; f.fillRect(x - 8, y + p / 2 - 1.6, 16, 1);
        }
      }
      if (!wovenFired && t > t0w + tWeave * .55) { wovenFired = true; o.onWoven && o.onWoven(); }
      if (row >= rows) { f.clearRect(0, 0, W, H); o.onDone && o.onDone(); return; }
      raf = requestAnimationFrame(frame);
    }
    if (reduce) {                                                   // finished cloth, no motion
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) cell(r, k);
      o.onWoven && o.onWoven(); o.onDone && o.onDone();
      return () => {};
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }

  /* yarn palette, taken from the catalogue */
  const YARN = {
    Ecru: "#efe6d6", White: "#f8f4ec", Rust: "#a8463b", Cherry: "#b3262e", Wine: "#7e2f2c", Mustard: "#c58a2f",
    Emerald: "#2f5e46", Sage: "#8a9a7b", Navy: "#34414f", Indigo: "#3b4a7a", Cocoa: "#6b4a3a", Charcoal: "#3a3a3a",
  };

  /* ================= 1. HOME: LOOM HERO (only if the journey is not the opening) ================= */
  const JHERO = !!$(".hero .hero-copy");   // the fibre-to-finished journey becomes the home opening
  const heroMedia = $(".hero .hero-media");
  if (heroMedia && $("img", heroMedia) && !reduce && !JHERO) {
    const img = $("img", heroMedia), C = YARN;
    const SETT = [[C.Ecru, 4], [C.Rust, 2], [C.Ecru, 2], [C.Rust, 6], [C.White, 1], [C.Wine, 2], [C.Ecru, 3],
      [C.Navy, 9], ["#56606b", 1], [C.Mustard, 3], [C.Ecru, 3], [C.Rust, 2], [C.Ecru, 5], [C.Navy, 2], [C.White, 3], [C.Mustard, 2], [C.Ecru, 3]];
    const threads = mirror(expand(SETT));
    heroMedia.classList.add("loom");
    const base = document.createElement("canvas"), front = document.createElement("canvas");
    base.className = "loom-cloth"; front.className = "loom-front";
    const tag = document.createElement("a");
    tag.className = "loom-tag"; tag.href = BASE + "/products.html?cat=table-kitchen-sets";
    tag.innerHTML = '<span class="loom-state">On the loom</span><b>Harvest Plaid</b><span>Coordinated table &amp; kitchen range</span>';
    heroMedia.append(base, front, tag);
    let stop = () => {};
    const run = () => {
      stop(); heroMedia.classList.remove("woven", "revealed");
      const W = heroMedia.clientWidth, H = heroMedia.clientHeight, p = Math.max(4, Math.min(7, Math.round(W / 150)));
      const visible = Math.max(p * 10, Math.min(H, innerHeight - heroMedia.getBoundingClientRect().top));
      stop = weave({ base, front, W, H, p, rows: Math.ceil(visible / p), warp: threads, weft: threads, structure: "twill",
        tWarp: 760, tWeave: 2300, onWoven: () => heroMedia.classList.add("woven"), onDone: () => heroMedia.classList.add("revealed") });
    };
    img.complete ? run() : img.addEventListener("load", run, { once: true });
  }

  /* ================= 2. FABRICS: WEAVE STUDIO ================= */
  const fabricHead = location.pathname.endsWith("/fabrics.html") && $("main .page-head");
  if (fabricHead) {
    const PATTERNS = {
      check: { n: 3, name: "Check", structure: "twill", spec: "2/2 twill, yarn-dyed check", like: ["Harvest Plaid", "products.html?cat=table-kitchen-sets"],
        build: ([a, b, c]) => { const s = mirror(expand([[a, 10], [b, 3], [a, 2], [c, 6], [a, 2], [b, 3], [a, 4], [c, 1]])); return [s, s]; } },
      gingham: { n: 2, name: "Gingham", structure: "plain", spec: "plain weave, yarn-dyed gingham", like: ["Recycled cotton kitchen towels", "products.html?cat=kitchen-textiles"],
        build: ([a, b]) => { const s = expand([[a, 7], [b, 7]]); return [s, s]; } },
      stripe: { n: 3, name: "Stripe", structure: "plain", spec: "plain weave, warp stripe", like: ["Coastal Stripe Woven Cushion", "product/cc-2503-01.html"],
        build: ([a, b, c]) => [mirror(expand([[a, 14], [b, 4], [a, 3], [c, 2], [a, 3], [b, 4]])), [a]] },
      herringbone: { n: 2, name: "Herringbone", structure: "herringbone", spec: "herringbone twill, two-tone", like: ["Emerald Herringbone Kitchen Towel Set", "product/2402-25.html"],
        build: ([a, b]) => [[b], [a]] },
    };
    const st = { pattern: "check", yarns: ["Ecru", "Navy", "Rust"], slot: 0 };
    const sec = document.createElement("section");
    sec.className = "section tight studio";
    sec.innerHTML = `
      <div class="wrap studio-grid">
        <div class="studio-loom"><canvas class="loom-cloth"></canvas><canvas class="loom-front"></canvas></div>
        <div class="studio-ctl">
          <span class="eyebrow">Weave studio</span>
          <h2>Weave your own <em>check.</em></h2>
          <p class="studio-lead">Choose a pattern and up to three yarns. We weave it in front of you, and you can send it to us as a sample request.</p>
          <div class="studio-row"><span class="studio-label">Pattern</span>
            <div class="studio-patterns" role="radiogroup" aria-label="Pattern">${Object.entries(PATTERNS).map(([k, v]) =>
              `<button type="button" role="radio" data-pattern="${k}">${v.name}</button>`).join("")}</div></div>
          <div class="studio-row"><span class="studio-label">Yarns <small>pick a slot, then a colour</small></span>
            <div class="studio-slots">${["Ground", "Accent", "Accent"].map((l, i) =>
              `<button type="button" data-slot="${i}"><i></i><span>${l}<b></b></span></button>`).join("")}</div>
            <div class="studio-palette">${Object.entries(YARN).map(([n, h]) =>
              `<button type="button" data-yarn="${n}" title="${n}" aria-label="${n}" style="--y:${h}"></button>`).join("")}</div></div>
          <p class="studio-spec" aria-live="polite"></p>
          <div class="btn-row"><a class="btn btn-primary" data-studio-sample>Request a sample in this</a>
            <a class="link" data-studio-like></a></div>
        </div>
      </div>`;
    fabricHead.closest(".wrap").after(sec);
    const loomBox = $(".studio-loom", sec), [cb, cf] = $$("canvas", loomBox);
    let stop = () => {}, timer = 0;
    function render(rew = true) {
      const P = PATTERNS[st.pattern], used = P.n;
      $$("[data-pattern]", sec).forEach(b => b.setAttribute("aria-checked", b.dataset.pattern === st.pattern));
      $$("[data-slot]", sec).forEach((b, i) => {
        b.hidden = i >= used; b.classList.toggle("on", i === st.slot);
        $("i", b).style.background = YARN[st.yarns[i]]; $("b", b).textContent = st.yarns[i];
      });
      $$("[data-yarn]", sec).forEach(b => b.classList.toggle("on", b.dataset.yarn === st.yarns[st.slot]));
      const names = st.yarns.slice(0, used);
      $(".studio-spec", sec).textContent = `${P.spec} · ${names.join(", ")}`;
      const brief = `Sample request from the weave studio: ${P.name}, ${P.spec}, yarns ${names.join(" / ")}.`;
      $("[data-studio-sample]", sec).href = `${BASE}/contact.html?intent=sample&brief=${encodeURIComponent(brief)}`;
      const like = $("[data-studio-like]", sec);
      like.href = `${BASE}/${P.like[1]}`; like.textContent = `See it in our range: ${P.like[0]}`;
      if (!rew) return;
      clearTimeout(timer);
      timer = setTimeout(() => {                                  // short pause so quick clicking doesn't restart it constantly
        stop();
        const W = loomBox.clientWidth, H = loomBox.clientHeight, p = Math.max(4, Math.round(W / 96));
        const [warp, weft] = P.build(names.map(n => YARN[n]));
        stop = weave({ base: cb, front: cf, W, H, p, warp, weft, structure: P.structure, tWarp: 420, tWeave: 1250 });
      }, 120);
    }
    sec.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.pattern) { st.pattern = b.dataset.pattern; st.slot = 0; render(); }
      else if (b.dataset.slot) { st.slot = +b.dataset.slot; render(false); }
      else if (b.dataset.yarn) {
        st.yarns[st.slot] = b.dataset.yarn;
        st.slot = (st.slot + 1) % PATTERNS[st.pattern].n;
        render();
      }
    });
    // weave the first one when the studio scrolls into view
    new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); render(); } }, { threshold: .3 }).observe(loomBox);
    render(false);
  }

  /* ================= 3. CATALOGUE: FOLD INTO QUOTE LIST ================= */
  const pulseCount = () => $$("[data-quote-count]").forEach(el => { el.classList.remove("stitched"); void el.offsetWidth; el.classList.add("stitched"); });
  document.addEventListener("click", e => {
    const btn = e.target.closest("[data-add]");
    if (!btn || btn.getAttribute("aria-pressed") === "true") return;    // only when adding, not removing
    const img = btn.closest(".card")?.querySelector(".ph img") || $("[data-main] img");
    const target = [$(".quote-link"), $(".menu-btn")].find(el => el && el.offsetParent);
    if (!img || !target || reduce) { setTimeout(pulseCount, 50); return; }
    const a = img.getBoundingClientRect(), b = target.getBoundingClientRect();
    const cloth = document.createElement("div");
    cloth.className = "fold-cloth";
    const src = `url("${img.currentSrc || img.src}")`, size = `${a.width}px ${a.height}px`;
    Object.assign(cloth.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height / 2 + "px" });
    cloth.style.setProperty("--src", src); cloth.style.setProperty("--size", size);
    // top half stays; bottom half is a flap that folds up over it, showing the back of the cloth
    cloth.innerHTML = '<div class="fc-top"></div><div class="fc-flap"><div class="fc-front"></div><div class="fc-back"></div></div>';
    document.body.append(cloth);
    const D = 1000 * slow, fold = .34;
    const cx = a.left + a.width / 2, cy = a.top + a.height / 4;               // centre of the folded piece
    const dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy;
    const end = 24 / a.width;
    cloth.querySelector(".fc-flap").animate([{ transform: "perspective(900px) rotateX(0deg)" }, { transform: "perspective(900px) rotateX(180deg)" }],
      { duration: D * fold, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
    cloth.animate([
      { transform: "none", offset: 0 },
      { transform: "translateY(-6px) scale(1.02)", offset: fold },                    // lifts as the fold lands
      { transform: `translate(${dx * .45}px, ${dy * .45 - 80}px) scale(${Math.max(end, .32)}) rotate(-5deg)`, offset: .7 },
      { transform: `translate(${dx}px, ${dy}px) scale(${end}) rotate(-10deg)`, opacity: .85, offset: 1 },
    ], { duration: D, easing: "cubic-bezier(.55,0,.25,1)" }).onfinish = () => { cloth.remove(); pulseCount(); };
  }, true);

  /* ================= 4. CAPABILITIES: THREAD THROUGH THE PROCESS ================= */
  const rows = location.pathname.endsWith("/capabilities.html") && $(".rows");
  if (rows) {
    const NS = "http://www.w3.org/2000/svg";
    rows.classList.add("threaded");
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "thread-svg"); svg.setAttribute("aria-hidden", "true");
    const ghost = document.createElementNS(NS, "path"), path = document.createElementNS(NS, "path"), needle = document.createElementNS(NS, "g");
    ghost.setAttribute("class", "thread-ghost"); path.setAttribute("class", "thread-line");
    needle.setAttribute("class", "thread-needle");
    needle.innerHTML = '<path d="M0,-17 L1.6,6 L0,10 L-1.6,6 Z"/><ellipse cx="0" cy="-12" rx=".7" ry="2.6" fill="#f7f3ec"/>';
    svg.append(ghost, path, needle); rows.prepend(svg);
    const items = $$(".row", rows);
    let len = 0, knots = [];
    function layout() {
      const H = rows.offsetHeight, X = 18;
      svg.setAttribute("viewBox", `0 0 40 ${H}`); svg.style.height = H + "px";
      knots = items.map(r => r.offsetTop + 44);
      let d = `M${X},0`, y0 = 0;
      knots.forEach((y, i) => {                                  // a looping running stitch between steps
        const mid = (y0 + y) / 2, s = i % 2 ? 1 : -1;
        d += ` C${X + 14 * s},${y0 + (mid - y0) * .6} ${X - 14 * s},${mid + (y - mid) * .4} ${X},${y}`;
        y0 = y;
      });
      d += ` L${X},${H}`;
      ghost.setAttribute("d", d); path.setAttribute("d", d);
      len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      $$(".thread-knot", svg).forEach(k => k.remove());
      knots.forEach(y => { const k = document.createElementNS(NS, "circle"); k.setAttribute("class", "thread-knot"); k.setAttribute("cx", X); k.setAttribute("cy", y); k.setAttribute("r", 5); svg.append(k); });
      update();
    }
    function update() {
      const r = rows.getBoundingClientRect(), H = rows.offsetHeight;
      const y = reduce ? H : Math.max(0, Math.min(H, innerHeight * .62 - r.top));   // the needle sits just below mid-screen
      let lo = 0, hi = len;                                       // path length at this height (path runs downwards)
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; path.getPointAtLength(m).y < y ? lo = m : hi = m; }
      path.style.strokeDashoffset = `${len - lo}`;
      const pt = path.getPointAtLength(lo), pt2 = path.getPointAtLength(Math.min(len, lo + 2));
      const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI - 90;
      needle.setAttribute("transform", `translate(${pt.x},${pt.y}) rotate(${ang})`);
      needle.style.opacity = y > 4 && y < H - 4 ? 1 : 0;
      $$(".thread-knot", svg).forEach((k, i) => k.classList.toggle("tied", knots[i] <= y));
      items.forEach((it, i) => it.classList.toggle("sewn", knots[i] <= y));
    }
    layout();
    addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    addEventListener("resize", layout);
  }

  /* ================= 5. CONTACT: ONE QUESTION AT A TIME ================= */
  const form = $("#quote-form");
  if (form) {
    const q = new URLSearchParams(location.search);
    const brief = q.get("brief"), ta = $("textarea[name=comments]", form);
    if (brief && ta && !ta.value) ta.value = brief;
    const fieldOf = sel => $(sel, form)?.closest(".field");
    const intentF = $("input[name=intent]", form).closest(".field");
    const two = $(".two", form), note = $("[data-buyer-note]", form), qlist = $("#quote-list", form);
    const prodF = fieldOf("#f-product"), qtyF = fieldOf("#f-qty"), customF = fieldOf("#f-custom"), msgF = fieldOf("#f-msg");
    const nameF = fieldOf("#f-name"), compF = fieldOf("#f-company"), mailF = fieldOf("#f-email"), ctryF = fieldOf("#f-country"), buyF = fieldOf("#f-buyer");
    const sendRow = $(".btn-row", form);
    // a delivery address, only asked for samples
    const addrF = document.createElement("div"); addrF.className = "field";
    addrF.innerHTML = '<label for="f-address">Where should we send the sample? *</label><textarea id="f-address" name="address" rows="3" placeholder="Name, street, city, postcode, country"></textarea>';
    const addr = $("textarea", addrF);

    const COPY = {
      quote:         ["What are you looking for?", "Anything we should know?", "Where should we send the prices?"],
      sample:        ["Which product would you like to see?", "Which design, colour or size?", "Where should we send it?"],
      customisation: ["What would you like to make?", "Tell us what to change", "Where should we reply?"],
    };
    const steps = [
      { el: [intentF], t: "What would you like?" },
      { el: [prodF, qlist, qtyF], k: 0 },
      { el: [customF, msgF], k: 1, optional: true },
      { el: [nameF, mailF, compF, addrF, ctryF, buyF, note], k: 2 },
    ];
    // build the step panels from the existing fields
    const wrap = document.createElement("div"); wrap.className = "fs-steps";
    steps.forEach((st, i) => {
      const panel = document.createElement("section"); panel.className = "fs-step"; panel.hidden = i !== 0;
      panel.innerHTML = `<h2 class="fs-q" tabindex="-1"></h2>`;
      const body = document.createElement("div"); body.className = i === 3 ? "fs-body two" : "fs-body";
      st.el.forEach(e => e && body.append(e));
      panel.append(body); st.panel = panel; st.title = $(".fs-q", panel); wrap.append(panel);
    });
    if (two && !two.children.length) two.hidden = true;
    form.prepend(wrap);
    const head = document.createElement("div"); head.className = "fs-head";
    head.innerHTML = '<div class="form-seam-track"><i></i></div><span class="fs-count"></span>';
    form.prepend(head);
    const nav = document.createElement("div"); nav.className = "fs-nav";
    nav.innerHTML = '<button type="button" class="fs-back">← Back</button><button type="button" class="btn btn-primary fs-next">Next</button><button type="button" class="fs-skip">Skip this</button>';
    wrap.after(nav);
    sendRow.classList.add("fs-send");
    const back = $(".fs-back", nav), next = $(".fs-next", nav), skip = $(".fs-skip", nav), fill = $(".form-seam-track i", head), count = $(".fs-count", head);
    form.classList.add("stepped");

    // step 1 as big tappable cards
    const cards = $$("label", intentF); intentF.classList.add("fs-cards");
    const HINT = { quote: "Prices, MOQ and lead time", sample: "Feel the fabric before you order", customisation: "Your colours, sizes or branding" };
    const LABEL = { quote: "Get prices", sample: "Request a sample", customisation: "Make it custom" };
    cards.forEach(l => {
      const v = $("input", l).value;
      const tn = [...l.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
      if (tn) tn.textContent = " " + (LABEL[v] || tn.textContent.trim());
      l.insertAdjacentHTML("beforeend", `<small>${HINT[v] || ""}</small>`);
    });
    const fl = $(".field-label", intentF); if (fl) fl.hidden = true;

    const intent = () => $("input[name=intent]:checked", form)?.value || "quote";
    let cur = 0;
    function show(i, focus = true) {
      cur = Math.max(0, Math.min(steps.length - 1, i));
      const it = intent(), sample = it === "sample";
      addrF.hidden = !sample; addr.required = sample;
      steps.forEach((st, k) => { st.panel.hidden = k !== cur; st.title.textContent = st.t || COPY[it][st.k]; });
      $("#f-company").required = !sample;   // a sample sent to someone's home does not need a company name
      $("label", compF).textContent = sample ? "Company (if any)" : "Company *";
      $("label", mailF).textContent = sample ? "Email *" : "Business email *";
      const last = cur === steps.length - 1;
      back.hidden = cur === 0; next.hidden = last || cur === 0; skip.hidden = !steps[cur].optional;
      sendRow.hidden = !last;
      $("button[type=submit]", sendRow).textContent = sample ? "Send sample request" : it === "customisation" ? "Send my idea" : "Get my quote";
      fill.style.clipPath = `inset(0 ${(1 - (cur + 1) / steps.length) * 100}% 0 0)`;
      count.textContent = `Step ${cur + 1} of ${steps.length}`;
      if (!reduce) steps[cur].panel.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
      if (focus) {
        const f = $("input:not([type=radio]), select, textarea", steps[cur].panel);
        (f && cur > 0 ? f : steps[cur].title).focus({ preventScroll: true });
        head.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
      }
    }
    function valid() {
      const bad = $$("input, select, textarea", steps[cur].panel).find(el => !el.closest("[hidden]") && !el.checkValidity());
      if (bad) { bad.reportValidity(); return false; }
      return true;
    }
    next.addEventListener("click", () => { if (valid()) show(cur + 1); });
    skip.addEventListener("click", () => show(cur + 1));
    back.addEventListener("click", () => show(cur - 1));
    cards.forEach(l => l.addEventListener("click", () => setTimeout(() => { if (cur === 0) show(1); }, reduce ? 0 : 220)));
    form.addEventListener("keydown", e => {
      if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && cur < steps.length - 1) { e.preventDefault(); if (valid()) show(cur + 1); }
    });
    // keep what was typed if the page is reloaded mid-way (this tab only, cleared on send)
    const KEY = "nirvana-form-draft", KEEP = ["name", "company", "email", "country", "quantity", "customisation", "comments", "address"];
    try {
      const d = JSON.parse(sessionStorage.getItem(KEY) || "{}");
      KEEP.forEach(k => { const el = form.elements[k]; if (el && d[k] && !el.value) el.value = d[k]; });
    } catch {}
    form.addEventListener("input", () => {
      const d = {}; KEEP.forEach(k => { const el = form.elements[k]; if (el?.value) d[k] = el.value; });
      try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch {}
    });
    form.addEventListener("submit", () => { if (form.checkValidity()) try { sessionStorage.setItem(KEY, "{}"); } catch {} });
    // arriving from "Get a quote" or "Request a sample" skips the first question
    show(q.get("intent") ? 1 : 0, false);
  }

  /* ================= SCROLL JOURNEY: something moves all the way down ================= */
  if (!reduce) {
    const vh = () => innerHeight;
    const onEnter = (els, fn, margin = "0px 0px -12% 0px") => {
      const ob = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fn(e.target); ob.unobserve(e.target); } }), { rootMargin: margin });
      els.forEach(el => ob.observe(el));
    };

    /* a. headings: words rise into place; italic words get a running-stitch underline */
    const split = node => {
      let i = 0;
      const walk = el => [...el.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const w = document.createElement("span"); w.className = "w";
            const s = document.createElement("span"); s.textContent = part; s.style.setProperty("--i", i++);
            w.append(s); frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
      walk(node);
      node.style.setProperty("--n", i);
      node.classList.add("words");
    };
    const heads = $$("main h1, main h2").filter(h => !h.closest(".studio"));
    heads.forEach(split);
    onEnter(heads, h => h.classList.add("words-in"), "0px 0px -8% 0px");

    /* b. photos unroll downwards like cloth as they arrive */
    const drops = $$(".split .img, .cat-card .img, .card .ph, .pdp [data-main]");
    drops.forEach(el => { el.classList.add("drop"); const sib = [...el.parentElement.parentElement.children].indexOf(el.parentElement); el.style.setProperty("--d", `${(Math.max(0, sib) % 4) * 90}ms`); });
    onEnter(drops, el => el.classList.add("dropped"), "0px 0px -6% 0px");

    /* c. numbers count up */
    const counters = $$(".hero-note span").filter(s => /\d/.test(s.textContent));
    onEnter(counters, s => {
      const m = s.textContent.match(/(\d+)/); if (!m) return;
      const n = +m[1], [pre, post] = s.textContent.split(m[1]), t0 = performance.now();
      const step = now => { const k = easeOut(clamp01((now - t0) / 1400)); s.textContent = pre + Math.round(n * k) + post; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });

    /* d. lists that get sewn: capability dividers, quality steps ticked off, buyer cards swing in like tags */
    const sewn = $$(".numbered > div, .steps li, .segments > div");
    sewn.forEach(el => { el.style.setProperty("--k", [...el.parentElement.children].indexOf(el)); el.classList.add("await"); });
    onEnter(sewn, el => el.classList.add("sewn-in"));

    /* e. fabric ribbon on the home page: two rows of swatches sliding in opposite directions */
    const catSec = $(".cat-grid")?.closest("section");
    let ribbon = null;
    if (catSec) {
      const IDS = ["cc-2503-01", "2402-25", "2408-01", "25001-10", "cc-2503-03", "2402-26", "2408-05", "dnr2406-05", "cc-2503-08", "2402-29",
        "2408-07", "25001-06", "cc-2503-11", "2402-33", "2408-02", "dnr2406-20", "cc-2503-13", "2402-34", "25001-14", "cc-2503-04", "24005-03", "2408-03", "25001-02", "dnr2406-12"];
      // pinked (zig-zag) edges, like a cut fabric sample
      const T = 14, pts = [];
      for (let i = 0; i <= T; i++) pts.push(`${(i / T) * 100}% ${i % 2 ? 0 : 2.6}%`);
      for (let i = 1; i <= T; i++) pts.push(`${i % 2 ? 100 : 97.4}% ${(i / T) * 100}%`);
      for (let i = T - 1; i >= 0; i--) pts.push(`${(i / T) * 100}% ${i % 2 ? 100 : 97.4}%`);
      for (let i = T - 1; i >= 1; i--) pts.push(`${i % 2 ? 0 : 2.6}% ${(i / T) * 100}%`);
      const pinked = `polygon(${pts.join(",")})`;
      const sw = ids => ids.map((id, i) => `<i style="background-image:url('${BASE}/assets/products/${id}-sm.webp');--r:${((i * 37) % 7) - 3}deg"></i>`).join("");
      const a = IDS.slice(0, 12), b = IDS.slice(12);
      ribbon = document.createElement("section");
      ribbon.className = "ribbon"; ribbon.setAttribute("aria-label", "Fabric samples from the range");
      ribbon.innerHTML = `<div class="ribbon-row" data-dir="-1">${sw(a.concat(a))}</div><div class="ribbon-row" data-dir="1">${sw(b.concat(b))}</div>
        <p class="ribbon-cap"><span>Woven</span><span>Embroidered</span><span>Printed</span><span>Tufted</span><span>Handloomed</span></p>`;
      ribbon.style.setProperty("--pinked", pinked);
      catSec.after(ribbon);
    }

    /* f. a swing tag hangs from the closing banner and sways with scroll speed */
    const band = $(".band .wrap");
    let tag = null;
    if (band) {
      tag = document.createElement("div");
      tag.className = "swing-tag"; tag.setAttribute("aria-hidden", "true");
      tag.innerHTML = '<i class="st-string"></i><div class="st-card"><i class="st-hole"></i><b>NIRVANA</b><span>OVERSEAS</span><em>Made in India</em><small>Samples on request</small></div>';
      band.classList.add("has-tag"); band.append(tag);
    }

    /* g. sewing progress: a line under the header that sews across as the page scrolls */
    const header = $(".site-header");
    let prog = null;
    if (header) {
      prog = document.createElement("div");
      prog.className = "sew-progress"; prog.setAttribute("aria-hidden", "true");
      prog.innerHTML = '<i></i><svg viewBox="-3 -14 6 28" width="6" height="28"><path d="M0,-12 L1.4,6 L0,9 L-1.4,6 Z"/><ellipse cx="0" cy="-8.5" rx=".6" ry="2" fill="#f7f3ec"/></svg>';
      header.append(prog);
    }

    /* one scroll loop for everything that follows the scroll position */
    const heroImg = $(".hero .hero-media img"), heroBox = heroImg && heroImg.closest(".hero-media");
    const bigImgs = $$(".split .img img");
    let lastY = scrollY, vel = 0, ang = 0, angV = 0, ticking = false;
    function frame() {
      ticking = false;
      const y = scrollY, H = vh(), docH = document.documentElement.scrollHeight - H;
      vel = vel * .8 + (y - lastY) * .2; lastY = y;

      if (prog) {
        const k = docH > 0 ? clamp01(y / docH) : 0;
        prog.style.setProperty("--p", k);
        prog.classList.toggle("on", y > 4);
      }
      if (heroBox && heroBox.classList.contains("revealed")) {               // the table drifts away as you leave the hero
        const k = clamp01(y / (heroBox.offsetHeight || 1));
        heroBox.style.setProperty("--hy", `${k * 60}px`); heroBox.style.setProperty("--hs", 1 + k * .06);
      }
      bigImgs.forEach(img => {                                               // gentle depth on large photos
        const r = img.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > H) return;
        const k = (r.top + r.height / 2 - H / 2) / H;
        img.style.transform = `translateY(${(k * -7).toFixed(2)}%) scale(1.14)`;
      });
      if (ribbon) {
        const r = ribbon.getBoundingClientRect();
        if (r.bottom > -200 && r.top < H + 200) {
          const off = (H - r.top) * .45;
          $$(".ribbon-row", ribbon).forEach(row => {
            const w = row.scrollWidth / 2, d = +row.dataset.dir;
            const x = d < 0 ? -(off % w) : -w + (off % w);
            row.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
          });
        }
      }
      if (tag) {                                                              // a damped spring pushed by scroll speed
        angV += -ang * .06 - angV * .12 + vel * .045;
        ang += angV;
        ang = Math.max(-28, Math.min(28, ang));
        tag.style.setProperty("--a", `${ang.toFixed(2)}deg`);
        if (Math.abs(ang) > .05 || Math.abs(angV) > .05 || Math.abs(vel) > .5) { requestAnimationFrame(frame); ticking = true; return; }
      }
      if (Math.abs(vel) > .5) { requestAnimationFrame(frame); ticking = true; }
    }
    const kick = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    kick();
    // the hero photo can follow the scroll once its reveal has finished
    heroBox && new MutationObserver(() => { if (heroBox.classList.contains("revealed")) setTimeout(() => { heroBox.classList.add("settled"); kick(); }, 1700); })
      .observe(heroBox, { attributes: true, attributeFilter: ["class"] });
  }

  /* ================= SITE-WIDE: STITCH DETAILS ================= */
  $$("main > section + section").forEach(sec => {
    const seam = document.createElement("div");
    seam.className = "seam"; seam.setAttribute("aria-hidden", "true"); seam.innerHTML = "<i></i>";
    sec.classList.add("seamed"); sec.prepend(seam);
  });
  const io = !reduce && "IntersectionObserver" in window && new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("sewn"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -12% 0px" });
  $$(".seam").forEach(s => io ? io.observe(s) : s.classList.add("sewn"));

  /* ================= SITE-WIDE: FABRIC TOUCH ================= */
  if (!reduce && matchMedia("(hover: hover)").matches) {
    const NS = "http://www.w3.org/2000/svg";
    const defs = document.createElementNS(NS, "svg");
    defs.setAttribute("width", 0); defs.setAttribute("height", 0); defs.style.position = "absolute";
    document.body.append(defs);
    $$(".cat-card .img, .card .ph").forEach((box, i) => {
      const img = $("img", box); if (!img) return;
      const id = "cloth" + i;
      defs.insertAdjacentHTML("beforeend",
        `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%">
           <feTurbulence type="fractalNoise" baseFrequency="0.006 0.022" numOctaves="2" seed="${i + 3}"/>
           <feDisplacementMap in="SourceGraphic" scale="0" xChannelSelector="R" yChannelSelector="G"/>
         </filter>`);
      const f = defs.lastElementChild, turb = f.firstElementChild, disp = f.lastElementChild;
      let energy = 0, phase = Math.random() * 10, raf = 0, last = null;
      box.classList.add("cloth");
      const tick = () => {
        energy *= .93; phase += .018 + energy * .002;
        turb.setAttribute("baseFrequency", `${(.006 + Math.sin(phase) * .0015).toFixed(4)} ${(.022 + Math.cos(phase * .7) * .004).toFixed(4)}`);
        disp.setAttribute("scale", energy.toFixed(2));
        if (energy > .15) raf = requestAnimationFrame(tick);
        else { disp.setAttribute("scale", 0); img.style.filter = ""; raf = 0; }
      };
      const poke = amt => { energy = Math.min(11, energy + amt); if (!raf) { img.style.filter = `url(#${id})`; raf = requestAnimationFrame(tick); } };
      box.addEventListener("pointerenter", e => { last = e; poke(7); });
      box.addEventListener("pointermove", e => { if (last) poke(Math.min(3, Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) * .08)); last = e; });
      box.addEventListener("pointerleave", () => { last = null; poke(4); });
    });
  }

  /* ================= HOME: COLLECTION WORLDS (cinematic stage) ================= */
  const heroSec = $(".hero");
  if (heroSec) {
    const IMG = id => `${BASE}/assets/products/${id.split("@")[0]}`;
    const POS = id => id.split("@")[1] || "50% 58%";
    const WORLDS = [
      { name: "Harvest Plaid", kicker: "Kitchen & Table Coordinates", word: "PLAID", img: "harvest-plaid-set-scene-lg.webp",
        line: "One plaid carried across the whole table and kitchen: tablecloth, runner, placemats, napkins, aprons, oven gloves and cushions.",
        chips: ["13 coordinated pieces", "Coordinated print"], coll: "kitchen-table-coordinates", pid: "hp-tablecloth",
        bg: "#6a2c1e", pal: ["#c0503a", "#2f4a5c", "#d69a2d", "#efe6d4"], sw: ["hp-placemat-sm.webp@24% 45%", "hp-napkin-sm.webp@50% 50%"] },
      { name: "Emerald Herringbone", kicker: "Recycled Cotton Kitchen Towels", word: "WEAVE", img: "2402-25-lg.webp",
        line: "Herringbone, waffle and gingham, yarn-dyed and woven in RC 80/20 recycled cotton. Three towels to a set, 45×70 cm.",
        chips: ["190 gsm", "Yarn-dyed weave", "MOQ 500 sets"], coll: "kitchen-towels-2402", pid: "2402-25",
        bg: "#0d4636", pal: ["#1f8a5e", "#f3f0e6", "#0a3328", "#f3f0e6"], sw: ["2402-25-sm.webp", "2402-34-sm.webp"] },
      { name: "Bobble Cross", kicker: "Handwoven Tassel Cushions", word: "LOOM", img: "cc-2503-09-lg.webp",
        line: "Handwoven cotton with a raised bobble motif, a navy band and tassels at every corner, backed in cotton duck.",
        chips: ["Handwoven", "Tufting & loops", "15 designs"], coll: "woven-tassel-2503", pid: "cc-2503-09",
        bg: "#1a2643", pal: ["#2e4277", "#efe6d4", "#c9a64a", "#efe6d4"], sw: ["cc-2503-08-sm.webp", "cc-2503-01-sm.webp"] },
      { name: "Damask Bloom", kicker: "Artisan Collection", word: "STITCH", img: "2408-01-lg.webp",
        line: "Dense hand embroidery on dyed cotton slub, finished by hand with a blanket-stitched edge.",
        chips: ["Hand embroidery", "50×50 cm", "14 designs"], coll: "artisan-collection", pid: "2408-01",
        bg: "#71451f", pal: ["#b4552d", "#8c8a5a", "#e9dcc3", "#d9a441"], sw: ["2408-01-sm.webp", "2408-05-sm.webp"] },
      { name: "Red Snowflake", kicker: "Signature Embroidered Cushions", word: "FESTIVE", img: "dnr2406-05-lg.webp",
        line: "Chain-stitch embroidery and bead work on dyed cotton, from a range of more than forty seasonal designs.",
        chips: ["Chain stitch", "Beadwork", "44 designs"], coll: "signature-cushions-2406", pid: "dnr2406-05",
        bg: "#861a22", pal: ["#c8323a", "#f4efe6", "#2f5a3a", "#f4efe6"], sw: ["dnr2406-05-sm.webp", "dnr2406-20-sm.webp"] },
      { name: "Charcoal Pinstripe", kicker: "Duvet Cover Sets", word: "STRIPE", img: "nr-250225-03_a-lg.webp",
        line: "Yarn-dyed pinstripe in 100% cotton with a solid back. Duvet cover 140×200 cm with a 70×90 cm pillow case.",
        chips: ["Yarn-dyed weave", "100% cotton", "Set of two"], coll: "bedding-duvet-sets", pid: "nr-250225-03",
        bg: "#343d47", pal: ["#5f6f80", "#eef0f2", "#b98b5e", "#eef0f2"], sw: ["nr-250225-03_a-sm.webp", "nr-250225-04_a-sm.webp"] },
    ];

    /* the "ingredients": textile props drawn in code */
    const PROPS = {
      cone(c) {
        let l = "";
        for (let y = 12; y <= 78; y += 3.4) { const hw = 8 + (y - 6) / 76 * 15; l += `M${30 - hw} ${y.toFixed(1)}Q30 ${(y + 2.6).toFixed(1)} ${30 + hw} ${y.toFixed(1)}`; }
        return `<svg viewBox="0 0 74 92"><path d="M53 62q16-8 8-28t10-32" fill="none" stroke="${c[0]}" stroke-width="1.6"/><path d="M22 6h16l15 76H7z" fill="${c[0]}"/>
          <path d="${l}" fill="none" stroke="rgba(0,0,0,.2)" stroke-width="1.1"/><path d="M22 6h16l15 76H7z" fill="url(#wvShade)"/>
          <ellipse cx="30" cy="82" rx="23" ry="5" fill="#d9c7a6"/><rect x="25.5" y="0" width="9" height="7" rx="1.5" fill="#e9dcc3"/></svg>`;
      },
      boll() {
        return `<svg viewBox="0 0 64 64"><path d="M32 36L13 52l12-6 7 16 7-16 12 6z" fill="#6b4a2f"/>
          <g fill="#f8f5ee" stroke="#e1d8c8" stroke-width="1"><circle cx="21" cy="29" r="12"/><circle cx="43" cy="29" r="12"/><circle cx="32" cy="17" r="12.5"/><circle cx="32" cy="33" r="11"/></g>
          <g fill="none" stroke="#e6ddcd" stroke-width="1.2"><path d="M26 22q4 3 2 8"/><path d="M38 22q-3 4 0 8"/></g></svg>`;
      },
      curl(c) {
        return `<svg viewBox="0 0 90 70"><path d="M4 50C20 66 40 60 38 42S18 22 30 12 64 10 60 30 40 52 58 58s26-10 28-24" fill="none" stroke="${c[0]}" stroke-width="2.4" stroke-linecap="round"/></svg>`;
      },
      tassel(c) {
        let f = ""; for (let i = 0; i < 13; i++) { const x = 21 + i * 1.6; f += `<path d="M${x.toFixed(1)} 40q${(i - 6) * .6} 22 ${((i - 6) * 1.3).toFixed(1)} 44"/>`; }
        return `<svg viewBox="0 0 64 96"><path d="M31 0v20" stroke="${c[1]}" stroke-width="1.6"/><ellipse cx="31" cy="27" rx="9" ry="9.5" fill="${c[1]}"/>
          <rect x="21" y="34" width="20" height="5" rx="2" fill="${c[0]}"/><g fill="none" stroke="${c[1]}" stroke-width="1.5" stroke-linecap="round">${f}</g></svg>`;
      },
      button(c) {
        return `<svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="22" fill="${c[2] || c[0]}"/><circle cx="25" cy="25" r="16" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2"/>
          <g fill="rgba(0,0,0,.45)"><circle cx="20" cy="20" r="2.6"/><circle cx="30" cy="20" r="2.6"/><circle cx="20" cy="30" r="2.6"/><circle cx="30" cy="30" r="2.6"/></g>
          <path d="M20 20l10 10M30 20L20 30" stroke="${c[1]}" stroke-width="1.6"/><circle cx="18" cy="15" r="6" fill="rgba(255,255,255,.18)"/></svg>`;
      },
      spool(c) {
        let l = ""; for (let y = 14; y <= 62; y += 3) l += `M14 ${y}h36`;
        return `<svg viewBox="0 0 64 78"><rect x="6" y="2" width="52" height="10" rx="3" fill="#b98652"/><rect x="6" y="64" width="52" height="10" rx="3" fill="#a87543"/>
          <rect x="13" y="12" width="38" height="52" fill="${c[0]}"/><path d="${l}" stroke="rgba(0,0,0,.16)" stroke-width="1"/><rect x="13" y="12" width="38" height="52" fill="url(#wvShadeH)"/></svg>`;
      },
      needle(c) {
        return `<svg viewBox="0 0 120 40"><path d="M6 30c30-24 60 14 84-10" fill="none" stroke="${c[0]}" stroke-width="1.6"/>
          <path d="M84 22L118 6l-30 20z" fill="#c9c6bf"/><path d="M84 22l4 4 30-20z" fill="#8f8b84"/><ellipse cx="90" cy="21" rx="3.4" ry="1.2" transform="rotate(-25 90 21)" fill="#3a3732"/></svg>`;
      },
      swatch: null,
    };
    const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="wvShade" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
      <linearGradient id="wvShadeH" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".4" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs></svg>`;
    // where props sit around the photo, in % of the visual box; d = depth (far < 1 < near)
    const SLOTS = [
      { x: 13, y: 17, d: .62, r: -18 }, { x: 80, y: 11, d: 1.05, r: 14 }, { x: 91, y: 47, d: .6, r: 30 }, { x: 10, y: 58, d: 1.08, r: -8 },
      { x: 82, y: 79, d: 1.55, r: -24 }, { x: 22, y: 89, d: .72, r: 12 }, { x: 93, y: 24, d: 1.32, r: -6 }, { x: 4, y: 35, d: 1.5, r: 22 },
    ];
    const KINDS = [
      ["cone", "swatch", "button", "curl", "cone", "boll", "swatch", "spool"],
      ["boll", "swatch", "curl", "cone", "swatch", "boll", "spool", "needle"],
      ["tassel", "swatch", "cone", "boll", "tassel", "curl", "swatch", "button"],
      ["needle", "swatch", "spool", "curl", "swatch", "button", "cone", "tassel"],
      ["button", "swatch", "needle", "curl", "swatch", "spool", "cone", "boll"],
      ["button", "swatch", "spool", "boll", "swatch", "curl", "needle", "cone"],
    ];
    const T = 12, pk = [];
    for (let i = 0; i <= T; i++) pk.push(`${(i / T) * 100}% ${i % 2 ? 0 : 4}%`);
    for (let i = 1; i <= T; i++) pk.push(`${i % 2 ? 100 : 96}% ${(i / T) * 100}%`);
    for (let i = T - 1; i >= 0; i--) pk.push(`${(i / T) * 100}% ${i % 2 ? 100 : 96}%`);
    for (let i = T - 1; i >= 1; i--) pk.push(`${i % 2 ? 0 : 4}% ${(i / T) * 100}%`);
    const PINKED = `polygon(${pk.join(",")})`;

    const sec = document.createElement("section");
    sec.className = "worlds";
    sec.setAttribute("aria-roledescription", "carousel");
    sec.setAttribute("aria-label", "Collections");
    sec.innerHTML = `${DEFS}
      <div class="wv-bar top"></div><div class="wv-bar bot"></div>
      <div class="wv-stage">
        <div class="wv-copy" aria-live="polite"></div>
        <div class="wv-visual">
          <div class="wv-word" aria-hidden="true"></div>
          <div class="wv-props back" aria-hidden="true"></div>
          <div class="wv-frame"></div>
          <div class="wv-props front" aria-hidden="true"></div>
        </div>
        <div class="wv-nav">
          <span class="wv-count"><b>01</b> / ${String(WORLDS.length).padStart(2, "0")}</span>
          <div class="wv-dots" role="tablist" aria-label="Choose a collection">${WORLDS.map((w, i) => `
            <button type="button" role="tab" aria-label="${w.name}" style="--c:${w.bg};background-image:url('${IMG(w.sw[0])}');background-position:${POS(w.sw[0])}">
              <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5"/></svg></button>`).join("")}</div>
          <div class="wv-arrows"><button type="button" data-step="-1" aria-label="Previous collection">←</button><button type="button" data-step="1" aria-label="Next collection">→</button></div>
        </div>
      </div>
      <div class="wv-grain" aria-hidden="true"></div>
      <div class="wv-marquee" aria-hidden="true"><div>${"Handwoven ✦ Hand embroidery ✦ Tufting ✦ Beadwork ✦ Yarn-dyed ✦ Rotary print ✦ Recycled cotton ✦ Coordinated print ✦ ".repeat(3)}</div></div>`;
    heroSec.after(sec);

    const copy = $(".wv-copy", sec), word = $(".wv-word", sec), frame = $(".wv-frame", sec), vis = $(".wv-visual", sec);
    const back = $(".wv-props.back", sec), front = $(".wv-props.front", sec), dots = $$(".wv-dots button", sec), count = $(".wv-count b", sec);
    const DUR = 7000;
    let cur = -1, timer = 0, started = false, inView = false, hover = false, busy = false;

    const anim = (el, kf, o) => reduce ? { finished: Promise.resolve(), cancel() {} } : el.animate(kf, o);

    function propEl(kind, w, slot, i) {
      const el = document.createElement("div");
      el.className = "wv-prop" + (slot.d < .8 ? " far" : slot.d > 1.3 ? " near" : "");
      el.style.cssText = `left:${slot.x}%;top:${slot.y}%;--d:${slot.d};--s:${(slot.d * (kind === "swatch" ? 1.25 : kind === "needle" ? 1.3 : 1)).toFixed(2)};--r:${slot.r}deg;--bob:${(5 + (i * 1.7) % 3).toFixed(1)}s;--bd:${(-i * .9).toFixed(1)}s`;
      const inner = kind === "swatch"
        ? `<i class="wv-swatch" style="background-image:url('${IMG(w.sw[i % w.sw.length])}');background-position:${POS(w.sw[i % w.sw.length])};clip-path:${PINKED}"></i>`
        : PROPS[kind](i % 2 ? [w.pal[2], w.pal[1], w.pal[0]] : w.pal);
      el.innerHTML = `<div class="wv-in"><div class="wv-bob">${inner}</div></div>`;
      return el;
    }

    function setWord(text) {
      const old = [...word.children];
      old.forEach((s, i) => anim(s, [{ transform: "none", opacity: 1 }, { transform: "translateY(-45%)", opacity: 0 }], { duration: 520, delay: i * 35, easing: "cubic-bezier(.6,0,.8,.4)", fill: "forwards" }).finished.then(() => s.remove()));
      const row = document.createElement("span"); row.className = "wv-letters";
      [...text].forEach((ch, i) => {
        const s = document.createElement("span"); s.textContent = ch; row.append(s);
        anim(s, [{ transform: "translateY(70%) rotate(4deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 1100, delay: 260 + i * 60, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      });
      word.append(row);
    }

    function setShot(w, dir) {
      const old = [...frame.children];
      old.forEach(o => { o.classList.add("leaving"); setTimeout(() => o.remove(), 1100); });
      const shot = document.createElement("div"); shot.className = "wv-shot";
      shot.innerHTML = `<img src="${IMG(w.img)}" alt="${w.name}, ${w.kicker.toLowerCase()}" decoding="async"><i class="wv-sheen"></i>`;
      frame.append(shot);
      anim(shot, [{ clipPath: dir < 0 ? "inset(100% 0 0 0)" : "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 1150, delay: 120, easing: "cubic-bezier(.7,0,.2,1)", fill: "backwards" });
    }

    function setProps(k, w) {
      [...back.children, ...front.children].forEach((p, i) => {
        const r = p.getBoundingClientRect(), vb = vis.getBoundingClientRect();
        const dx = r.left + r.width / 2 - (vb.left + vb.width / 2), dy = r.top + r.height / 2 - (vb.top + vb.height / 2), m = Math.hypot(dx, dy) || 1;
        anim(p.firstChild, [{ transform: "none", opacity: 1 }, { transform: `translate(${dx / m * 260}px,${dy / m * 200}px) rotate(${dx > 0 ? 70 : -70}deg) scale(.6)`, opacity: 0 }],
          { duration: 700, delay: i * 25, easing: "cubic-bezier(.5,0,.9,.5)", fill: "forwards" }).finished.then(() => p.remove());
      });
      SLOTS.forEach((slot, i) => {
        const el = propEl(KINDS[k][i], w, slot, i);
        (slot.d > 1 ? front : back).append(el);
        const dx = slot.x - 50, dy = slot.y - 50, m = Math.hypot(dx, dy) || 1;
        anim(el.firstChild, [{ transform: `translate(${dx / m * 320}px,${dy / m * 240}px) rotate(${dx > 0 ? -90 : 90}deg) scale(.5)`, opacity: 0 }, { transform: "none", opacity: 1 }],
          { duration: 1300, delay: 380 + i * 70, easing: "cubic-bezier(.18,.9,.28,1.12)", fill: "backwards" });
      });
    }

    function setCopy(w, k) {
      const html = `<p class="wv-kicker"><span>${String(k + 1).padStart(2, "0")}</span>${w.kicker}</p>
        <h2 class="wv-title">${w.name}</h2>
        <p class="wv-line">${w.line}</p>
        <ul class="wv-chips">${w.chips.map(c => `<li>${c}</li>`).join("")}</ul>
        <div class="wv-ctas"><a class="wv-cta" href="${BASE}/products.html?c=${w.coll}">Explore the collection <span aria-hidden="true">→</span></a>
        <a class="wv-sample" href="${BASE}/contact.html?intent=sample&amp;product=${w.pid}">Request a sample</a></div>`;
      const kids = [...copy.children];
      if (!kids.length || reduce) { copy.innerHTML = html; }
      else {
        kids.forEach((c, i) => anim(c, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-14px)" }], { duration: 320, delay: i * 30, easing: "ease-in", fill: "forwards" }));
        setTimeout(() => { copy.innerHTML = html; reveal(); }, 380);
        return;
      }
      reveal();
      function reveal() {
        [...copy.children].forEach((c, i) => anim(c, [{ opacity: 0, transform: "translateY(26px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }],
          { duration: 900, delay: 120 + i * 90, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }));
      }
    }

    function show(k, dir = 1) {
      k = (k + WORLDS.length) % WORLDS.length;
      if (k === cur || busy) return;
      busy = true; setTimeout(() => busy = false, reduce ? 0 : 650);
      const w = WORLDS[k];
      sec.style.setProperty("--bg", w.bg);
      sec.style.setProperty("--accent", w.pal[0]);
      setShot(w, dir); setWord(w.word); setProps(k, w); setCopy(w, k);
      count.textContent = String(k + 1).padStart(2, "0");
      dots.forEach((d, i) => { d.setAttribute("aria-selected", i === k); d.classList.toggle("on", i === k); });
      cur = k;
      restart();
    }
    function restart() {
      clearTimeout(timer);
      sec.classList.remove("ticking"); void sec.offsetWidth;
      if (reduce || !inView || hover || document.hidden) return;
      sec.classList.add("ticking");
      timer = setTimeout(() => show(cur + 1, 1), DUR);
    }

    dots.forEach((d, i) => d.addEventListener("click", () => show(i, i > cur ? 1 : -1)));
    $$("[data-step]", sec).forEach(b => b.addEventListener("click", () => show(cur + +b.dataset.step, +b.dataset.step)));
    sec.addEventListener("keydown", e => { if (e.key === "ArrowRight") show(cur + 1, 1); if (e.key === "ArrowLeft") show(cur - 1, -1); });
    const stage = $(".wv-stage", sec);
    stage.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { hover = true; restart(); } });
    stage.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { hover = false; restart(); } sec.style.setProperty("--mx", 0); sec.style.setProperty("--my", 0); });
    stage.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const r = stage.getBoundingClientRect();
      sec.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
      sec.style.setProperty("--my", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
    });
    let sx = null;
    vis.addEventListener("pointerdown", e => { sx = e.clientX; });
    addEventListener("pointerup", e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 45) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });
    document.addEventListener("visibilitychange", restart);

    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView && !started) { started = true; show(0); } else restart();
    }, { threshold: .35 }).observe(sec);

    // scroll: letterbox bars close in while the stage is centred; marquee runs with the scroll
    const bars = $$(".wv-bar", sec), mq = $(".wv-marquee > div", sec);
    let st = false;
    const onScroll = () => {
      st = false;
      const r = sec.getBoundingClientRect(), H = innerHeight;
      if (r.bottom < -50 || r.top > H + 50) return;
      const off = Math.min(1, Math.abs((r.top + r.height / 2) - H / 2) / (H * .75));
      sec.style.setProperty("--lb", (1 - off).toFixed(3));
      sec.style.setProperty("--sy", ((r.top + r.height / 2 - H / 2) / H).toFixed(3));
      mq.style.transform = `translate3d(${(-((H - r.top) * .35) % (mq.scrollWidth / 3)).toFixed(1)}px,0,0)`;
    };
    addEventListener("scroll", () => { if (!st) { st = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    if (reduce) sec.classList.add("still");
  }

  /* ================= FIBRE TO FINISHED PIECE: a scroll-scrubbed making-of ================= */
  {
    const heroHome = $(".hero");
    const capsHead = /\/capabilities\.html$/.test(location.pathname) && $("main .page-head");
    if (heroHome || capsHead) {
      const INTRO = !!heroHome;
      const CH = [
        { n: "Fibre", h: "It starts <br>as <em>fibre.</em>", p: "Cotton and recycled cotton, chosen for how the finished piece has to feel, wash and wear." },
        { n: "Yarn", h: "Spun, then <br>dyed to <br><em>your shade.</em>", p: "For checks, stripes and herringbones the yarn is dyed before weaving, so the colour runs right through the cloth." },
        { n: "Weave", h: "Woven, <br><em>thread by <br>thread.</em>", p: "Warp and weft set to the design: plain weave, herringbone, waffle or handloom." },
        { n: "Colour", h: "Coloured <br>to <em>your <br>brief.</em>", p: "Any design can be adapted in colour, size, fabric and finish for your range, then sampled for your sign-off." },
        { n: "Make", h: "Cut, sewn <br>and <em>finished.</em>", p: "Panels are cut, stitched and finished with the trims the design calls for: tassels, embroidery, zips." },
        { n: "Ship", h: "Checked, <br>packed, <br><em>shipped.</em>", p: "Every piece is inspected, finished with your labels and tags, then packed and shipped from Noida.", cta: 1 },
      ];
      const sec = document.createElement("section");
      sec.className = "journey";
      sec.setAttribute("aria-label", "How a piece is made, from fibre to finished product");
      sec.innerHTML = `<div class="jr-pin">
        <canvas class="jr-cv" aria-hidden="true"></canvas>
        <p class="jr-kicker">From fibre to finished piece</p>
        ${CH.map((c, i) => `<div class="jr-ch ${i % 2 ? "right" : "left"}"><span class="jr-no">${String(i + 1).padStart(2, "0")} · ${c.n}</span>
          <h2 class="jr-h">${c.h}</h2><p>${c.p}</p>${c.cta ? `<div class="jr-cta"><a class="btn btn-primary" href="${BASE}/contact.html?intent=quote">Get a quote</a>
          <a class="btn btn-outline" href="${BASE}/contact.html?intent=sample&amp;product=hp-cushion">Request a sample</a></div>` : ""}</div>`).join("")}
        <div class="jr-rail" aria-hidden="true"><span class="jr-count"><b>01</b> / 06</span><span class="jr-name">Fibre</span><i><b></b></i><span class="jr-hint">Scroll</span></div>
      </div>`;
      if (INTRO) {
        sec.classList.add("as-hero");
        const intro = document.createElement("div"); intro.className = "jr-intro";
        intro.append($(".hero-copy", heroHome));
        const cue = document.createElement("p"); cue.className = "jr-cue"; cue.setAttribute("aria-hidden", "true");
        cue.innerHTML = "Scroll to watch a cushion being made <i></i>";
        $(".jr-pin", sec).append(intro, cue);
        heroHome.replaceWith(sec);
        // start the stage at the very top of the page, behind the top bar and the sticky menu, so the first view is centred
        const lift = () => { sec.style.marginTop = "0px"; sec.style.marginTop = `-${Math.round(sec.getBoundingClientRect().top + scrollY)}px`; };
        lift(); addEventListener("resize", lift);
      } else capsHead.after(sec);
      const introEl = $(".jr-intro", sec), kickerEl = $(".jr-kicker", sec), railEl = $(".jr-rail", sec);
      const U0 = INTRO ? -.45 : 0;   // the scroll range starts with the opening view on the home page

      const cv = $(".jr-cv", sec), ctx = cv.getContext("2d");
      const chs = $$(".jr-ch", sec), countB = $(".jr-count b", sec), nameEl = $(".jr-name", sec);
      const fab = document.createElement("canvas"), fx2 = fab.getContext("2d");
      let W = 0, H = 0, dpr = 1, S = 0, cx = 0, cy = 0, cx0 = 0, cy0 = 0, cyI = 0, bS = 1, mob = false, now = 0;
      const t0 = performance.now();

      const seg = (u, a, b) => clamp01((u - a) / (b - a));
      const io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const lerp = (a, b, t) => a + (b - a) * t;
      let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const FIB = Array.from({ length: 80 }, () => ({ a: rnd() * Math.PI * 2, r: .2 + rnd() * .8, b: (rnd() - .5) * 2, w: .5 + rnd() * .9, s: rnd() }));

      // plaid sett and three colourways
      const N = 64;
      const SETT = [0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 2, 2, 2, 0, 0, 0, 3, 3, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
      const sett = i => { const m = SETT.length * 2 - 2, k = i % m; return SETT[k < SETT.length ? k : m - k]; };
      const PALS = [["#efe6d4", "#b5432f", "#2f4a5c", "#d69a2d"], ["#eef0f2", "#2e4277", "#1c2a44", "#9fb3c8"], ["#f3f0e6", "#1f8a5e", "#0e3b2d", "#c9a64a"]];
      const NAMES = ["Harvest", "Indigo", "Emerald"];

      function size() {
        dpr = Math.min(2, devicePixelRatio || 1);
        const r = cv.getBoundingClientRect();
        W = cv.width = Math.round(r.width * dpr); H = cv.height = Math.round(r.height * dpr);
        mob = r.width < 900;
        // fit the whole scene (cones on top, chips and tag below) into the space the menu and the words leave free
        const hdr = ($(".site-header")?.offsetHeight || 70) * dpr;
        const top = hdr + (mob ? 12 : 28) * dpr;
        const chTop = Math.min(...chs.map(c => c.offsetTop)) * dpr;
        const bottom = mob ? chTop - 14 * dpr : H - 66 * dpr;
        const avail = Math.max(120 * dpr, bottom - top);
        S = Math.min(W * (mob ? .72 : .3), avail / 1.66);
        cy0 = top + (avail - 1.6 * S) / 2 + .84 * S;
        if (INTRO && mob) {
          // the opening view still has the top bar above the menu; fit the boll into the gap above the headline
          const tI = top + ($(".topbar")?.offsetHeight || 0) * dpr, gap = $(".jr-intro", sec).offsetTop * dpr - 10 * dpr - tI;
          bS = Math.max(.35, Math.min(1, gap / (.56 * S)));
          cyI = tI + gap / 2 - .045 * S * bS - .2 * S;
        }
        cx0 = W / 2;
        fab.width = fab.height = Math.max(2, Math.round(S * .9));
      }

      /* ---- pieces ---- */
      function boll(x, y, R, al) {
        if (al <= 0) return;
        ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y);
        ctx.fillStyle = "#6b4a2f";
        [-2.3, -1.55, -.85, -.15].forEach(a0 => {
          const a = a0 + Math.PI; ctx.beginPath(); ctx.moveTo(0, R * .35);
          ctx.quadraticCurveTo(Math.cos(a - .5) * R * .9, R * .35 - Math.sin(a - .5) * R * .9 * -1, Math.cos(a) * R * 1.15, R * .35 + Math.sin(a) * -R * 1.15 * -1);
          ctx.quadraticCurveTo(Math.cos(a + .5) * R * .9, R * .35 + Math.sin(a + .5) * R * .9, 0, R * .35); ctx.fill();
        });
        [[-.55, .05], [.55, .05], [0, -.48], [-.3, .38], [.3, .38]].forEach(([ox, oy]) => {
          const g = ctx.createRadialGradient(ox * R - R * .15, oy * R - R * .2, R * .05, ox * R, oy * R, R * .6);
          g.addColorStop(0, "#fffdf8"); g.addColorStop(1, "#e2d9c8");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox * R, oy * R, R * .56, 0, 7); ctx.fill();
        });
        ctx.restore();
      }
      function rope(x, y0, y1, w, al, twist) {
        if (al <= 0 || y0 <= y1) return;
        ctx.save(); ctx.globalAlpha = al; ctx.lineCap = "round";
        ctx.strokeStyle = "#d9cdb6"; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
        ctx.strokeStyle = "rgba(120,100,70,.45)"; ctx.lineWidth = w * .28;
        const step = w * 1.6;
        for (let y = y0; y > y1; y -= step) { ctx.beginPath(); ctx.moveTo(x - w / 2, y + ((twist * step) % step)); ctx.lineTo(x + w / 2, y - step * .6 + ((twist * step) % step)); ctx.stroke(); }
        ctx.restore();
      }
      function cone(x, y, s, wind, dye, col, al) {
        if (al <= 0) return;
        const h = S * .62 * s, y0 = y - h / 2, y1 = y + h / 2;
        const tw = S * .04 * s, bw = S * .1 * s, gw = S * .045 * s * wind;
        const half = yy => lerp(tw, bw, (yy - y0) / h) + gw * (.35 + .65 * (yy - y0) / h);
        ctx.save(); ctx.globalAlpha = al;
        ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.beginPath(); ctx.ellipse(x, y1 + h * .04, bw * 1.5, h * .035, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#d8c29a"; ctx.beginPath(); ctx.moveTo(x - tw * .8, y0 - h * .06); ctx.lineTo(x + tw * .8, y0 - h * .06); ctx.lineTo(x + bw, y1); ctx.lineTo(x - bw, y1); ctx.closePath(); ctx.fill();
        if (wind > 0) {
          ctx.beginPath(); ctx.moveTo(x - half(y0), y0);
          for (let yy = y0; yy <= y1; yy += h / 30) ctx.lineTo(x + half(yy), yy);
          for (let yy = y1; yy >= y0; yy -= h / 30) ctx.lineTo(x - half(yy), yy);
          ctx.closePath(); ctx.save(); ctx.clip();
          ctx.fillStyle = "#eee5d3"; ctx.fillRect(x - S, y0, S * 2, h);
          if (dye > 0) {
            const dy = y1 - dye * h * 1.05;
            ctx.fillStyle = col; ctx.fillRect(x - S, dy, S * 2, y1 - dy);
            const g = ctx.createLinearGradient(0, dy - h * .06, 0, dy + h * .02); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, col);
            ctx.fillStyle = g; ctx.fillRect(x - S, dy - h * .06, S * 2, h * .08);
          }
          ctx.strokeStyle = "rgba(0,0,0,.13)"; ctx.lineWidth = Math.max(1, dpr * .8);
          for (let yy = y0 + 2; yy < y1; yy += Math.max(2.5 * dpr, h / 60)) { ctx.beginPath(); ctx.moveTo(x - half(yy), yy); ctx.quadraticCurveTo(x, yy + h * .012, x + half(yy), yy); ctx.stroke(); }
          const g2 = ctx.createLinearGradient(x - bw * 1.6, 0, x + bw * 1.6, 0);
          g2.addColorStop(0, "rgba(0,0,0,.28)"); g2.addColorStop(.42, "rgba(255,255,255,.18)"); g2.addColorStop(1, "rgba(0,0,0,.3)");
          ctx.fillStyle = g2; ctx.fillRect(x - S, y0, S * 2, h);
          ctx.restore();
        }
        ctx.restore();
        return { top: y0, bot: y1, half };
      }
      function renderFabric(warp, rows, palOf) {
        const F = fab.width, c = F / N;
        fx2.clearRect(0, 0, F, F);
        for (let i = 0; i < N; i++) {
          const P = PALS[palOf(i)];
          fx2.fillStyle = P[sett(i)];
          const wovenH = Math.min(warp * F, Math.floor(rows) * c);
          fx2.fillRect(i * c, 0, c, wovenH);
          fx2.fillRect(i * c + c * .18, wovenH, c * .64, Math.max(0, warp * F - wovenH));
          fx2.fillStyle = "rgba(0,0,0,.1)"; fx2.fillRect(i * c + c * .82, 0, c * .18, warp * F);
        }
        const R = Math.floor(rows), part = rows - R;
        for (let j = 0; j < Math.min(N, R + 1); j++) {
          const lim = j < R ? N : Math.floor(part * N);
          for (let i = 0; i < lim; i++) {
            if ((i + j) % 4 >= 2) continue;
            const P = PALS[palOf(i)];
            fx2.fillStyle = P[sett(j)]; fx2.fillRect(i * c, j * c, c, c);
            fx2.fillStyle = "rgba(255,255,255,.12)"; fx2.fillRect(i * c, j * c, c, c * .2);
            fx2.fillStyle = "rgba(0,0,0,.12)"; fx2.fillRect(i * c, j * c + c * .8, c, c * .2);
          }
        }
      }
      function perimeterPath(x0, y0, x1, y1, t) {
        const w = x1 - x0, h = y1 - y0, L = 2 * (w + h); let d = t * L;
        const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
        ctx.beginPath(); ctx.moveTo(x0, y0); let head = [x0, y0];
        for (let k = 0; k < 4 && d > 0; k++) {
          const [ax, ay] = pts[k], [bx, by] = pts[k + 1], len = Math.hypot(bx - ax, by - ay), f = Math.min(1, d / len);
          head = [ax + (bx - ax) * f, ay + (by - ay) * f]; ctx.lineTo(...head); d -= len;
        }
        return head;
      }
      function cushionPath(x0, y0, x1, y1, b) {
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        ctx.beginPath(); ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(mx, y0 + b, x1, y0); ctx.quadraticCurveTo(x1 - b, my, x1, y1);
        ctx.quadraticCurveTo(mx, y1 - b, x0, y1); ctx.quadraticCurveTo(x0 + b, my, x0, y0); ctx.closePath();
      }
      function tassel(x, y, ang, len, al) {
        if (len <= 0) return;
        ctx.save(); ctx.globalAlpha *= al; ctx.translate(x, y); ctx.rotate(ang);
        ctx.fillStyle = "#b5432f"; ctx.beginPath(); ctx.arc(0, len * .12, len * .12, 0, 7); ctx.fill();
        ctx.strokeStyle = "#c99a3e"; ctx.lineWidth = Math.max(1, dpr * 1.3); ctx.lineCap = "round";
        for (let k = -5; k <= 5; k++) { ctx.beginPath(); ctx.moveTo(k * len * .018, len * .22); ctx.lineTo(k * len * .045, len); ctx.stroke(); }
        ctx.restore();
      }

      /* ---- the scene as a function of u (0..6) ---- */
      function draw(u) {
        ctx.clearRect(0, 0, W, H);
        const side = u < .5 ? 1 : Math.cos(Math.PI * (u - .5));
        cx = mob ? cx0 : cx0 + side * W * .085;
        cy = mob && INTRO ? lerp(cyI, cy0, io(seg(u, -.3, .15))) : cy0;
        const grow = INTRO ? io(clamp01((now - t0) / 1600)) : 1, idle = Math.max(0, 1 - Math.max(0, u) * 1.4);
        const F = S * .9, fxL = cx - F / 2, fyT = cy + S * .06 - F / 2, c = F / N;

        // 1. fibre: the boll's fibres are drawn out and twisted into a strand
        const R = S * .2 * (mob && INTRO ? lerp(bS, 1, io(seg(u, -.3, .15))) : 1), bx = cx, by0 = cy + S * .2;
        const drop = io(seg(u, 1.0, 1.4)), bAl = 1 - drop;
        const by = by0 + drop * S * .9;
        const e = io(seg(u, .12, 1));
        const conv = by - R * .9 - e * S * .32;
        if (bAl > 0) {
          ctx.save(); ctx.globalAlpha = .16 * bAl; ctx.fillStyle = "#3a2a1a";
          ctx.beginPath(); ctx.ellipse(bx, by + R * 1.35, R * 1.1, R * .14, 0, 0, 7); ctx.fill(); ctx.restore();
          boll(bx, by + (1 - grow) * S * .15, R * (1 - e * .12) * (.6 + .4 * grow), bAl * grow);
          ctx.save(); ctx.globalAlpha = bAl * .75 * grow; ctx.strokeStyle = "#d8ccb4"; ctx.lineCap = "round";
          FIB.forEach(f => {
            const sx = bx + Math.cos(f.a) * f.r * R * .9, sy = by + Math.sin(f.a) * f.r * R * .7 - R * .15;
            const ex = bx, ey = conv, len = Math.min(1, .12 + e * 1.1 + f.s * .1);
            const kx = (sx + ex) / 2 + f.b * R * (1 - e) * 1.2 + Math.sin(now / 900 + f.s * 9) * R * .16 * idle, ky = (sy + ey) / 2;
            ctx.lineWidth = f.w * dpr; ctx.beginPath(); ctx.moveTo(sx, sy);
            for (let t = .1; t <= len + .001; t += .1) { const a = 1 - t; ctx.lineTo(a * a * sx + 2 * a * t * kx + t * t * ex, a * a * sy + 2 * a * t * ky + t * t * ey); }
            ctx.stroke();
          });
          ctx.restore();
          rope(bx, conv, conv - e * S * .5, 5 * dpr, bAl * e, u * 6);
        }

        // 2. yarn: a cone winds up, is dyed, then joins two more
        const wind = io(seg(u, 1.05, 1.6)), dye = io(seg(u, 1.55, 1.95));
        const move = io(seg(u, 1.95, 2.35));
        const coneY = lerp(cy + S * .02, fyT - S * .3, move), sc = lerp(1, .42, move);
        const coneAl = seg(u, .98, 1.1) * (1 - seg(u, 3.05, 3.3));
        const spread = S * .36;
        if (coneAl > 0) {
          [-1, 1].forEach((sd, k) => {
            const ox = cx + sd * lerp(W * .6, spread, move);
            cone(ox, coneY, sc, 1, 1, k ? PALS[0][3] : PALS[0][2], coneAl * move);
          });
          const g = cone(cx, coneY, sc, wind, dye, PALS[0][1], coneAl);
          if (wind > 0 && wind < 1) {
            const yy = g.top + (g.bot - g.top) * (.5 + .42 * Math.sin(wind * 38));
            ctx.save(); ctx.strokeStyle = "#cbbd9f"; ctx.lineWidth = 1.6 * dpr; ctx.beginPath();
            ctx.moveTo(cx - S * .9, cy + S * .75); ctx.quadraticCurveTo(cx - S * .5, yy + S * .2, cx - g.half(yy), yy); ctx.stroke(); ctx.restore();
          }
        }

        // 3. weave: warp drops from the cones, weft fills row by row
        const warp = io(seg(u, 2.3, 2.6)), rows = seg(u, 2.55, 3.25) * N;
        if (warp > 0) {
          const w1 = io(seg(u, 3.35, 3.6)), w2 = io(seg(u, 3.7, 3.95)), w3 = io(seg(u, 4.0, 4.2));
          const palOf = i => { const x = (i + .5) / N; let k = 0; if (x < w1) k = 1; if (x < w2) k = 2; if (x < w3) k = 0; return k; };
          renderFabric(warp, rows, palOf);

          // threads from cones to the warp
          const thr = (1 - seg(u, 2.95, 3.25)) * warp;
          if (thr > 0) {
            ctx.save(); ctx.globalAlpha = thr * .7; ctx.lineWidth = Math.max(1, dpr * .9);
            for (let i = 0; i < N; i++) {
              const s = sett(i); if (!s) continue;
              const ox = s === 1 ? cx : cx + (s === 2 ? -spread : spread);
              ctx.strokeStyle = PALS[0][s]; ctx.beginPath(); ctx.moveTo(ox, coneY + S * .13); ctx.lineTo(fxL + (i + .5) * c, fyT); ctx.stroke();
            }
            ctx.restore();
          }

          // 5. make: cut, trim, seam, puff, tassels
          const cut = seg(u, 4.3, 4.55), trim = io(seg(u, 4.55, 4.72)), seam = seg(u, 4.72, 4.95), puff = io(seg(u, 4.95, 5.15)), tas = io(seg(u, 5.05, 5.25));
          const m = F * .07, x0 = fxL + m, y0 = fyT + m, x1 = fxL + F - m, y1 = fyT + F - m;
          // 6. packed: a carton rises, the cushion drops in, the flaps close, tape and a shipping label go on
          const boxIn = io(seg(u, 5.42, 5.6)), drop = io(seg(u, 5.56, 5.72)), flaps = io(seg(u, 5.72, 5.85)), tape = seg(u, 5.84, 5.9), lab = io(seg(u, 5.88, 5.97));
          const bw = F * 1.1, bh = F * .62, dp = bh * .24, bxL = cx - bw / 2, bxR = cx + bw / 2;
          const boxTop = fyT + F * .54 + (1 - boxIn) * (H - fyT);
          const fade = 1;
          if (boxIn > 0) {
            ctx.save(); ctx.globalAlpha = .2 * boxIn; ctx.fillStyle = "#2a2018";
            ctx.beginPath(); ctx.ellipse(cx, boxTop + bh + F * .035, bw * .6, F * .05, 0, 0, 7); ctx.fill(); ctx.restore();
            ctx.fillStyle = "#7d5c3b"; ctx.beginPath(); ctx.moveTo(bxL, boxTop); ctx.lineTo(bxL + dp * .7, boxTop - dp); ctx.lineTo(bxR - dp * .7, boxTop - dp); ctx.lineTo(bxR, boxTop); ctx.closePath(); ctx.fill();
          }
          ctx.save();
          if (flaps >= 1) ctx.globalAlpha = 0;
          { const dy = drop * (boxTop + bh * .32 - (fyT + F / 2)), ds = 1 - drop * .32;
            ctx.translate(cx, fyT + F / 2 + dy); ctx.scale(ds, ds); ctx.translate(-cx, -(fyT + F / 2)); }
          // shadow
          ctx.save(); ctx.globalAlpha *= (1 - boxIn) * (.14 + puff * .12); ctx.fillStyle = "#2a2018";
          ctx.beginPath(); ctx.ellipse(cx, fyT + F + S * .05, F * .42, F * .045, 0, 0, 7); ctx.fill(); ctx.restore();
          if (trim < 1) { ctx.save(); ctx.globalAlpha = fade * (1 - trim); const k = 1 + trim * .1; ctx.translate(cx, fyT + F / 2); ctx.scale(k, k); ctx.drawImage(fab, -F / 2, -F / 2, F, F); ctx.restore(); }
          if (trim > 0) {
            ctx.save(); cushionPath(x0, y0, x1, y1, puff * F * .05); ctx.clip();
            const k = 1 + puff * .03; ctx.translate(cx, fyT + F / 2); ctx.scale(k, k); ctx.drawImage(fab, -F / 2, -F / 2, F, F); ctx.restore();
            if (puff > 0) {
              ctx.save(); cushionPath(x0, y0, x1, y1, puff * F * .05); ctx.clip();
              const g = ctx.createRadialGradient(cx - F * .1, fyT + F * .4, F * .05, cx, fyT + F / 2, F * .62);
              g.addColorStop(0, `rgba(255,255,255,${.16 * puff})`); g.addColorStop(.6, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${.32 * puff})`);
              ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.restore();
            }
          }
          if (cut > 0 && trim < 1) {
            ctx.save(); ctx.globalAlpha *= 1 - trim; ctx.setLineDash([7 * dpr, 5 * dpr]); ctx.strokeStyle = "#1f1c18"; ctx.lineWidth = 1.4 * dpr;
            const hd = perimeterPath(x0, y0, x1, y1, cut); ctx.stroke(); ctx.setLineDash([]);
            if (cut < 1) { ctx.fillStyle = "#1f1c18"; ctx.font = `${22 * dpr}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("✂", hd[0], hd[1]); }
            ctx.restore();
          }
          if (seam > 0) {
            const s2 = F * .035; ctx.save(); ctx.globalAlpha *= 1 - puff * .55; ctx.setLineDash([6 * dpr, 4 * dpr]); ctx.strokeStyle = "#f7f3ec"; ctx.lineWidth = 1.8 * dpr;
            perimeterPath(x0 + s2, y0 + s2, x1 - s2, y1 - s2, seam); ctx.stroke(); ctx.restore();
          }
          if (tas > 0) {
            const L = F * .13 * tas;
            tassel(x0, y0, Math.PI * .75, L, 1); tassel(x1, y0, -Math.PI * .75, L, 1);
            tassel(x1, y1, -Math.PI * .25, L, 1); tassel(x0, y1, Math.PI * .25, L, 1);
          }
          // 6. checked and tagged
          const chk = seg(u, 5.3, 5.55), tag = io(seg(u, 5.42, 5.72));
          if (chk > 0) {
            const r = F * .085, sx = x1 - r * .2, sy = y0 + r * .2;
            ctx.save(); ctx.globalAlpha *= Math.min(1, chk * 3) * .92; ctx.fillStyle = "#4f5138";
            ctx.beginPath(); ctx.arc(sx, sy, r * Math.min(1, chk * 2.5), 0, 7); ctx.fill();
            ctx.strokeStyle = "#f7f3ec"; ctx.lineWidth = 2.4 * dpr; ctx.lineCap = "round"; ctx.lineJoin = "round";
            const p = seg(chk, .35, 1); ctx.beginPath(); ctx.moveTo(sx - r * .42, sy);
            if (p > 0) ctx.lineTo(sx - r * .42 + r * .3 * Math.min(1, p * 2), sy + r * .3 * Math.min(1, p * 2));
            if (p > .5) ctx.lineTo(sx - r * .12 + r * .55 * (p - .5) * 2, sy + r * .3 - r * .62 * (p - .5) * 2);
            ctx.stroke(); ctx.restore();
          }
          if (tag > 0) {
            const ax = x0 + F * .02, ay = y1 - F * .02, sw = Math.sin(u * 14) * .06 * (1 - seg(u, 5.72, 5.9));
            ctx.save(); ctx.translate(ax, ay); ctx.rotate(.35 + sw);
            const len = F * .16 * tag;
            ctx.globalAlpha *= 1 - drop;
            ctx.strokeStyle = "#5d5850"; ctx.lineWidth = 1.2 * dpr; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
            ctx.globalAlpha *= tag; ctx.translate(0, len);
            const tw = F * .16, th = F * .22;
            ctx.fillStyle = "#f2efe6"; ctx.strokeStyle = "rgba(0,0,0,.15)";
            ctx.beginPath(); ctx.moveTo(-tw * .28, 0); ctx.lineTo(tw * .28, 0); ctx.lineTo(tw / 2, th * .14); ctx.lineTo(tw / 2, th); ctx.lineTo(-tw / 2, th); ctx.lineTo(-tw / 2, th * .14); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#1f1c18"; ctx.textAlign = "center"; ctx.font = `500 ${tw * .14}px Cormorant Garamond, serif`; ctx.fillText("NIRVANA", 0, th * .45);
            ctx.font = `italic ${tw * .13}px Cormorant Garamond, serif`; ctx.fillStyle = "#9c5230"; ctx.fillText("Made in India", 0, th * .7);
            ctx.restore();
          }
          ctx.restore();
          if (boxIn > 0) {
            const g = ctx.createLinearGradient(0, boxTop, 0, boxTop + bh); g.addColorStop(0, "#d2ab79"); g.addColorStop(1, "#b78d5c");
            ctx.fillStyle = g; ctx.fillRect(bxL, boxTop, bw, bh);
            ctx.strokeStyle = "rgba(70,45,20,.28)"; ctx.lineWidth = dpr; ctx.strokeRect(bxL, boxTop, bw, bh);
            ctx.fillStyle = "rgba(70,45,20,.55)"; ctx.textAlign = "left"; ctx.textBaseline = "top";
            ctx.font = `600 ${bh * .15}px Jost, sans-serif`; ctx.fillText("↑↑", bxL + bw * .07, boxTop + bh * .14);
            ctx.font = `500 ${bh * .058}px Jost, sans-serif`; ctx.fillText("THIS WAY UP", bxL + bw * .07, boxTop + bh * .36);
            ctx.fillText("FRAGILE · KEEP DRY", bxL + bw * .07, boxTop + bh * .47);
            // the two flaps swing up and over
            [-1, 1].forEach(sd => {
              const A = [cx + sd * bw / 2, boxTop], B = [cx + sd * (bw / 2 - dp * .7), boxTop - dp];
              const lift = Math.sin(Math.PI * flaps) * bw * .22;
              const far = (P, closedY) => [lerp(P[0] + sd * bw * .17, cx, flaps), lerp(P[1] - bw * .4, closedY, flaps) - lift];
              const A2 = far(A, boxTop), B2 = far(B, boxTop - dp);
              ctx.fillStyle = flaps > .5 ? "#d8b384" : "#a7804f";
              ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...B2); ctx.lineTo(...A2); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = "rgba(70,45,20,.25)"; ctx.stroke();
            });
            if (tape > 0) {
              const tw = bw * .1; ctx.fillStyle = "rgba(226,206,160,.95)";
              ctx.beginPath(); ctx.moveTo(cx - tw / 2, boxTop); ctx.lineTo(cx - tw / 2 * .8, boxTop - dp); ctx.lineTo(cx + tw / 2 * .8, boxTop - dp); ctx.lineTo(cx + tw / 2, boxTop); ctx.closePath(); ctx.fill();
              ctx.fillRect(cx - tw / 2, boxTop, tw, bh * .3 * tape);
            }
            if (lab > 0) {
              const lw = bw * .36, lh = bh * .52, k = 1.25 - .25 * lab;
              ctx.save(); ctx.globalAlpha *= lab; ctx.translate(cx + bw * .1 + lw / 2, boxTop + bh * .35 + lh / 2); ctx.rotate(-.03); ctx.scale(k, k);
              ctx.fillStyle = "#fbf8f1"; ctx.fillRect(-lw / 2, -lh / 2, lw, lh); ctx.strokeStyle = "rgba(0,0,0,.12)"; ctx.strokeRect(-lw / 2, -lh / 2, lw, lh);
              ctx.fillStyle = "#1f1c18"; ctx.textAlign = "left"; ctx.textBaseline = "top";
              const px = -lw / 2 + lw * .08;
              ctx.font = `600 ${lh * .1}px Jost, sans-serif`; ctx.fillText("NIRVANA OVERSEAS", px, -lh / 2 + lh * .09);
              ctx.font = `${lh * .085}px Jost, sans-serif`; ctx.fillStyle = "#5d5850"; ctx.fillText("Noida, India", px, -lh / 2 + lh * .25);
              ctx.fillStyle = "#9c5230"; ctx.font = `italic ${lh * .13}px Cormorant Garamond, serif`; ctx.fillText("→ to your door", px, -lh / 2 + lh * .39);
              ctx.fillStyle = "#1f1c18";
              for (let i = 0, x = px; x < lw / 2 - lw * .08; i++) { const w = (i * 7 % 3 + 1) * lw * .012; ctx.fillRect(x, lh * .18, w, lh * .22); x += w + lw * .014; }
              ctx.restore();
            }
          }

          // 4. colourway chips under the cloth
          const chipAl = seg(u, 3.25, 3.4) * (1 - seg(u, 4.2, 4.35));
          if (chipAl > 0) {
            const act = u < 3.48 ? 0 : u < 3.83 ? 1 : u < 4.1 ? 2 : 0;
            ctx.save(); ctx.globalAlpha = chipAl; ctx.textAlign = "center"; ctx.textBaseline = "top";
            ctx.font = `${12 * dpr}px Jost, sans-serif`;
            [0, 1, 2].forEach(n => {
              const x = cx + (n - 1) * S * .3, y = fyT + F + S * .13, r = S * .045, P = PALS[n];
              const on = n === act;
              ctx.fillStyle = P[1]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
              ctx.fillStyle = P[2]; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * .25, Math.PI * 1.25); ctx.fill();
              ctx.lineWidth = 1.5 * dpr; ctx.strokeStyle = on ? "#1f1c18" : "rgba(0,0,0,.15)"; ctx.beginPath(); ctx.arc(x, y, r + 4 * dpr, 0, 7); ctx.stroke();
              ctx.fillStyle = on ? "#1f1c18" : "#8a8378"; ctx.fillText(NAMES[n], x, y + r + 10 * dpr);
            });
            ctx.restore();
          }

          // the shuttle running the current weft row
          if (rows > 0 && rows < N) {
            const j = Math.floor(rows), f = rows - j, dir = j % 2 ? -1 : 1;
            const sx = fxL + (dir > 0 ? f : 1 - f) * F, sy = fyT + (j + .5) * c;
            ctx.save(); ctx.fillStyle = "#8a5a33"; ctx.translate(sx, sy); ctx.beginPath();
            ctx.moveTo(-S * .07, 0); ctx.quadraticCurveTo(0, -S * .022, S * .07, 0); ctx.quadraticCurveTo(0, S * .022, -S * .07, 0); ctx.fill();
            ctx.fillStyle = PALS[0][sett(j)]; ctx.fillRect(-S * .025, -S * .006, S * .05, S * .012); ctx.restore();
          }
        }
      }

      /* ---- scroll drives u; smoothed so the scrub feels like film ---- */
      let target = 0, shown = null, raf = 0, lastK = -1, inView = true;
      new IntersectionObserver(([en]) => { inView = en.isIntersecting; if (inView) kick(); }).observe(sec);
      function readScroll() {
        const r = sec.getBoundingClientRect(), span = r.height - innerHeight;
        target = U0 + clamp01(-r.top / span) * (6 - U0);
      }
      function tick() {
        raf = 0;
        const d = target - shown;
        now = performance.now();
        shown = Math.abs(d) < .002 || reduce || shown === null ? target : shown + d * .16;
        draw(shown);
        const u = shown;
        chs.forEach((el, i) => {
          const dist = u - (i + .5);
          let o = clamp01((.5 - Math.abs(dist)) * 4.2);
          if (i === 0 && u < .5) o = INTRO ? clamp01((u + .2) * 3) : 1; if (i === CH.length - 1 && u > 5.5) o = 1;
          el.style.opacity = o; el.style.transform = `translateY(calc(${mob ? 0 : -50}% + ${(-dist * 46).toFixed(1)}px))`;
          el.style.pointerEvents = o > .6 ? "auto" : "none";
        });
        if (introEl) {
          const o = clamp01(-u * 4.5 - .1);
          introEl.style.opacity = o; introEl.style.transform = `translateY(calc(${mob ? 0 : -50}% + ${(-Math.max(0, u - U0) * 40).toFixed(1)}px))`;
          introEl.style.pointerEvents = o > .5 ? "auto" : "none"; introEl.style.visibility = o > 0 ? "visible" : "hidden";
          $(".jr-cue", sec).style.opacity = clamp01(-u * 6 - 1.4);
          const ro = clamp01((u + .25) * 3);
          kickerEl.style.opacity = ro; railEl.style.setProperty("--ro", ro);
        }
        const k = Math.max(0, Math.min(5, Math.floor(u)));
        if (k !== lastK) { lastK = k; countB.textContent = String(k + 1).padStart(2, "0"); nameEl.textContent = CH[k].n; }
        sec.style.setProperty("--p", clamp01(u / 6).toFixed(4));
        sec.classList.toggle("scrolled", u > U0 + .08);
        const breathing = INTRO && inView && !reduce && u < .75;
        if (shown !== target || breathing) raf = requestAnimationFrame(tick);
      }
      const kick = () => { readScroll(); if (!raf) raf = requestAnimationFrame(tick); };
      addEventListener("scroll", kick, { passive: true });
      addEventListener("resize", () => { size(); shown = null; kick(); });
      size(); kick();
      document.fonts && document.fonts.ready.then(() => { shown = null; kick(); });
    }
  }

})();
