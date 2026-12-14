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

  /* ================= 1. HOME: LOOM HERO ================= */
  const heroMedia = $(".hero .hero-media");
  if (heroMedia && $("img", heroMedia) && !reduce) {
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

  /* ================= 5. CONTACT: STITCH PROGRESS ================= */
  const form = $("#quote-form");
  if (form) {
    const brief = new URLSearchParams(location.search).get("brief");
    const ta = $("textarea[name=comments]", form);
    if (brief && ta && !ta.value) ta.value = brief;
    const req = $$("[required]", form).filter(el => el.type !== "hidden");
    const bar = document.createElement("div");
    bar.className = "form-seam"; bar.innerHTML = '<div class="form-seam-track"><i></i></div><span></span>';
    form.prepend(bar);
    const fill = $("i", bar), label = $("span", bar);
    const check = () => {
      const groups = new Set(), done = new Set();
      req.forEach(el => { const k = el.type === "radio" ? "r:" + el.name : el; groups.add(k); if (el.type === "radio" ? el.checked : el.value.trim()) done.add(k); });
      const k = groups.size ? done.size / groups.size : 0;
      fill.style.clipPath = `inset(0 ${(1 - k) * 100}% 0 0)`;
      label.textContent = k >= 1 ? "Brief complete, ready to send" : `${done.size} of ${groups.size} required details`;
      bar.classList.toggle("done", k >= 1);
    };
    form.addEventListener("input", check); form.addEventListener("change", check); check();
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

})();
