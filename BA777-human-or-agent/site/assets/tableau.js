// Tableau dashboard embed (BA777 Team B06)
// Uses the Tableau Embedding API v3 <tableau-viz> web component and always embeds the LIVE
// published view, never a static export.

// TEAM: paste the two published dashboard URLs here, and nowhere else. EITHER kind works,
// with no other code change:
//   (a) Tableau Cloud (MSBA site; viewers must sign in): open the dashboard, Share → Copy Link.
//       A link from the address bar (https://<pod>.online.tableau.com/#/site/<site>/views/<Workbook>/<Dashboard>)
//       also works; it is converted to the embeddable /t/<site>/views/... form below.
//   (b) Tableau Public (anyone can view, no sign-in): https://public.tableau.com/views/<Workbook>/<Dashboard>
//       For a public.tableau.com URL the sign-in note is hidden and the Public embedding script is loaded.
const TABLEAU_URLS = {
  dash1: "https://public.tableau.com/views/B06HumanorAgent/P1Thedecision_1", // P1 | The decision
  dash2: "https://public.tableau.com/views/B06HumanorAgent/P2Isapriciermodelworthit_1", // P2 | Is a pricier model worth it?
};
// TEAM: set to true once assets/dashboard-1.png and assets/dashboard-2.png (1440 × 900 screenshots)
// are in the folder. They are shown only as a fallback for viewers who can't load the live view.
// (While false, the page doesn't request them, so there is no 404 in the console.)
const TABLEAU_SCREENSHOTS = true;

(function () {
  const DASH_W = 1440, DASH_H = 900;    // fixed dashboard size set in Tableau Desktop
  const TIMEOUT_MS = 15000;            // no "firstinteractive" by then → sign-in needed or load failed
  const root = document.getElementById("tableau");
  if (!root) return;
  const stage = root.querySelector(".tab-stage");
  const frame = root.querySelector(".viz-frame");
  const fallback = root.querySelector(".viz-fallback");
  const status = root.querySelector(".viz-status");
  const small = root.querySelector(".viz-small");
  const signin = root.querySelector(".viz-signin");
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const vizzes = {};                   // key -> { el, state: "loading" | "ready" | "failed" }
  let current = tabs[0].dataset.key, scriptPromise = null, started = false;

  // Convert any Tableau Cloud / Server / Public link to the form <tableau-viz src> expects.
  function embedUrl(raw) {
    if (!raw) return "";
    try {
      const u = new URL(raw.trim());
      const m = u.hash.match(/^#\/(?:site\/([^/]+)\/)?views\/([^?]+)/);
      if (m) return u.origin + (m[1] ? "/t/" + m[1] : "") + "/views/" + m[2];
      return u.origin + u.pathname;     // drop ?:iid=1, :embed, etc.
    } catch (e) { return ""; }
  }

  const isPublic = (url) => !!url && new URL(url).hostname === "public.tableau.com";
  const tabLabel = (key) => (tabs.find((t) => t.dataset.key === key) || tabs[0]).textContent.trim();

  // Load the Embedding API from the same Tableau host that serves the view (Tableau's advice;
  // for Tableau Cloud this is the pod, e.g. https://10ax.online.tableau.com).
  function loadApi(origin) {
    if (customElements.get("tableau-viz")) return Promise.resolve();
    if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.type = "module";
      s.src = origin + "/javascripts/api/tableau.embedding.3.latest.min.js";
      s.onload = () => customElements.whenDefined("tableau-viz").then(resolve);
      s.onerror = () => { scriptPromise = null; reject(new Error("Embedding API failed to load")); };
      document.head.append(s);
    });
    return scriptPromise;
  }

  // Scale the fixed 1440 × 900 dashboard down to the column width (phones, small laptops).
  function fit() {
    const w = stage.clientWidth || DASH_W, k = Math.min(1, w / DASH_W);
    frame.style.transform = k < 1 ? `scale(${k})` : "";
    stage.style.height = (frame.hidden ? 0 : Math.round(DASH_H * k)) + "px";
    const url = embedUrl(TABLEAU_URLS[current]);
    small.hidden = frame.hidden || !url || k >= 0.7;
    if (url) small.querySelector("a").href = url;
    signin.hidden = frame.hidden || !url || isPublic(url);   // Cloud needs a sign-in; Public does not
  }

  function setStatus(text) { status.textContent = text; status.hidden = !text; }

  function showFallback(key, reason) {
    const url = embedUrl(TABLEAU_URLS[key]);
    frame.hidden = true; fit();
    fallback.hidden = false;
    const pub = isPublic(url);
    fallback.querySelector(".fb-note").textContent = !url
      ? "The live dashboard link is coming soon."
      : pub ? "The live dashboard could not load here. Open it on Tableau Public instead."
      : "Sign in to the MSBA Tableau Cloud site to view the live dashboard.";
    const open = fallback.querySelector(".fb-open"), retry = fallback.querySelector(".fb-retry");
    open.hidden = !url;
    if (url) { open.href = url; open.textContent = pub ? "Open the dashboard on Tableau Public" : "Open the dashboard in Tableau Cloud"; }
    retry.hidden = !url || reason === "empty";
    setStatus("");
    showShot(key);
  }

  // Screenshot fallback: only inserted once it has loaded, so a missing file shows nothing.
  function showShot(key) {
    const box = fallback.querySelector(".fb-shot");
    const src = "assets/" + (key === "dash2" ? "dashboard-2.png" : "dashboard-1.png");
    box.replaceChildren(); box.hidden = true;
    if (!TABLEAU_SCREENSHOTS) return;
    const img = new Image();
    img.alt = tabLabel(key) + " (static screenshot of the Tableau dashboard; the live version is linked above)";
    img.width = DASH_W; img.height = DASH_H; img.decoding = "async";
    img.onload = () => { if (current === key) { box.append(img); box.hidden = false; } };
    img.src = src;
  }

  function showLive(key) {
    fallback.hidden = true; frame.hidden = false;
    for (const k in vizzes) vizzes[k].el.hidden = k !== key;
    fit();
  }

  function mount(key) {
    const url = embedUrl(TABLEAU_URLS[key]);
    if (!url) return showFallback(key, "empty");
    const v = vizzes[key];
    if (v && v.state === "ready") { setStatus(""); return showLive(key); }
    if (v && v.state === "loading") { setStatus("Loading the live dashboard from Tableau…"); return showLive(key); }
    if (v) { v.el.remove(); delete vizzes[key]; }  // "failed": rebuild on retry

    setStatus("Loading the live dashboard from Tableau…");
    loadApi(new URL(url).origin).then(() => {
      const el = document.createElement("tableau-viz");
      el.setAttribute("src", url);
      el.setAttribute("width", DASH_W);
      el.setAttribute("height", DASH_H);
      el.setAttribute("toolbar", "hidden");
      el.setAttribute("hide-tab-bar", "");
      el.setAttribute("title", tabLabel(key));
      const rec = { el, state: "loading" };
      vizzes[key] = rec;
      const fail = () => { if (rec.state !== "loading") return; rec.state = "failed"; if (current === key) showFallback(key, "failed"); };
      const timer = setTimeout(fail, TIMEOUT_MS);
      el.addEventListener("firstinteractive", () => {
        clearTimeout(timer); rec.state = "ready"; if (current === key) { setStatus(""); showLive(key); }
        // Tell assets/insights.js the live viz is ready, so it can listen for mark selections.
        document.dispatchEvent(new CustomEvent("b06:vizready", { detail: { el, key } }));
      });
      el.addEventListener("vizloaderror", () => { clearTimeout(timer); fail(); });
      frame.append(el);
      if (current === key) showLive(key);
    }).catch(() => showFallback(key, "failed"));
  }

  function select(key, focus) {
    current = key;
    tabs.forEach((t) => {
      const on = t.dataset.key === key;
      t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    mount(key);
  }

  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t.dataset.key));
    t.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      select(n.dataset.key, true);
    });
  });
  fallback.querySelector(".fb-retry").addEventListener("click", () => mount(current));

  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(fit, 100); });

  // Load the viz only when the section comes near the viewport (like loading="lazy").
  function start() { if (started) return; started = true; select(current); }
  if (!embedUrl(TABLEAU_URLS[current])) start();  // nothing to load: show the fallback right away
  else if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: "400px" });
    io.observe(root);
  } else start();
})();
