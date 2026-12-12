// PWA contract suite — the installable app (manifest, icons, service worker,
// install UI) for both the static SPA and the Next.js build.
//
// Loads index.html in jsdom and exercises the install flow end to end:
// the prompt event is captured, the button appears, a click calls prompt()
// exactly once, and the guide sheet explains the manual route afterwards.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const readBin = (rel) => fs.readFileSync(path.join(ROOT, rel));
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

let pass = 0,
  fail = 0;
const ok = (name, cond) => {
  if (cond) {
    pass++;
    console.log("✓ " + name);
  } else {
    fail++;
    console.log("✗ " + name);
  }
};
const section = (title) => console.log("\n" + title);

// ============================================================
// 1. The web app manifest (root, static build)
// ============================================================
section("manifest.webmanifest");
ok("manifest.webmanifest exists at the root", exists("manifest.webmanifest"));

let manifest = null;
try {
  manifest = JSON.parse(read("manifest.webmanifest"));
  ok("manifest.webmanifest is valid JSON", true);
} catch (err) {
  ok("manifest.webmanifest is valid JSON", false);
}

if (manifest) {
  ok(
    "manifest has a name and a short name",
    !!manifest.name && !!manifest.short_name && manifest.short_name.length <= 12,
  );
  ok(
    "manifest start_url and scope are the app root",
    manifest.start_url === "/" && manifest.scope === "/",
  );
  ok(
    "manifest display is standalone (opens without browser chrome)",
    ["standalone", "minimal-ui", "fullscreen"].includes(manifest.display),
  );
  ok(
    "manifest has a theme colour and a background colour",
    /^#[0-9a-f]{6}$/i.test(manifest.theme_color || "") &&
      /^#[0-9a-f]{6}$/i.test(manifest.background_color || ""),
  );
  ok("manifest declares a language and direction", !!manifest.lang && !!manifest.dir);

  const icons = manifest.icons || [];
  const any192 = icons.find((i) => i.sizes === "192x192" && i.purpose === "any");
  const any512 = icons.find((i) => i.sizes === "512x512" && i.purpose === "any");
  const maskable = icons.find(
    (i) => i.sizes === "512x512" && (i.purpose || "").includes("maskable"),
  );
  ok("manifest declares a 192×192 'any' icon", !!any192);
  ok("manifest declares a 512×512 'any' icon", !!any512);
  ok("manifest declares a 512×512 'maskable' icon", !!maskable);
  ok(
    "every manifest icon is a PNG",
    icons.length > 0 && icons.every((i) => i.type === "image/png"),
  );

  // Every icon the manifest points at must exist and match its declared size.
  let iconFilesOk = true;
  for (const icon of icons) {
    const rel = icon.src.replace(/^\//, "");
    if (!exists(rel)) {
      iconFilesOk = false;
      console.log("   missing icon file: " + rel);
      continue;
    }
    const meta = await sharp(path.join(ROOT, rel)).metadata();
    const [w, h] = icon.sizes.split("x").map(Number);
    if (meta.width !== w || meta.height !== h) {
      iconFilesOk = false;
      console.log(`   ${rel} is ${meta.width}×${meta.height}, manifest says ${icon.sizes}`);
    }
  }
  ok("every manifest icon exists with the declared dimensions", iconFilesOk);
}

// ============================================================
// 2. The generated icon set
// ============================================================
section("icons");
ok("the CSDA 2027 term logo source exists", exists("art/termlogo2027.png"));
if (exists("art/termlogo2027.png")) {
  const logo = await sharp(path.join(ROOT, "art/termlogo2027.png")).metadata();
  ok(
    "the term logo source is the transparent 1471×459 PNG",
    logo.width === 1471 && logo.height === 459 && logo.format === "png" && logo.hasAlpha,
  );
  const publicLogoPath = "public/art/termlogo2027.png";
  const publicLogo = exists(publicLogoPath)
    ? await sharp(path.join(ROOT, publicLogoPath)).metadata()
    : null;
  ok(
    "the Next.js public logo is a transparent 1471×459 PNG under 35 KB",
    publicLogo?.width === 1471 &&
      publicLogo.height === 459 &&
      publicLogo.format === "png" &&
      publicLogo.hasAlpha &&
      fs.statSync(path.join(ROOT, publicLogoPath)).size < 35_000,
  );
  const whiteLogoPath = "public/art/term bw logo 2027.png";
  const whiteLogo = exists(whiteLogoPath)
    ? await sharp(path.join(ROOT, whiteLogoPath)).metadata()
    : null;
  ok(
    "the white public logo is a transparent 1471×459 PNG under 35 KB",
    whiteLogo?.width === 1471 &&
      whiteLogo.height === 459 &&
      whiteLogo.format === "png" &&
      whiteLogo.hasAlpha &&
      fs.statSync(path.join(ROOT, whiteLogoPath)).size < 35_000,
  );
}

const EXPECTED_ICONS = [
  ["icons/icon-192.png", 192],
  ["icons/icon-512.png", 512],
  ["icons/icon-maskable-512.png", 512],
  ["icons/apple-touch-icon.png", 180],
];
for (const [rel, size] of EXPECTED_ICONS) {
  if (!exists(rel)) {
    ok(`${rel} exists`, false);
    continue;
  }
  const meta = await sharp(path.join(ROOT, rel)).metadata();
  ok(
    `${rel} is a ${size}×${size} PNG`,
    meta.width === size && meta.height === size && meta.format === "png",
  );
  // Icons are opaque so launchers never render a black square.
  const { data, info } = await sharp(path.join(ROOT, rel))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let opaque = true;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 255) {
      opaque = false;
      break;
    }
  }
  ok(`${rel} is fully opaque (no transparent corners)`, opaque && info.channels === 4);
}

// The maskable icon keeps the logo inside the 80% safe zone.
if (exists("icons/icon-maskable-512.png")) {
  const meta = await sharp(path.join(ROOT, "icons/icon-maskable-512.png"))
    .metadata();
  const { data, info } = await sharp(
    path.join(ROOT, "icons/icon-maskable-512.png"),
  )
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let minX = info.width,
    minY = info.height,
    maxX = 0,
    maxY = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const o = (y * info.width + x) * info.channels;
      // Ignore the charcoal background and bound all visible logo pixels.
      if (
        Math.abs(data[o] - 35) > 18 ||
        Math.abs(data[o + 1] - 31) > 18 ||
        Math.abs(data[o + 2] - 32) > 18
      ) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const span = Math.max(maxX - minX, maxY - minY);
  const safe = Math.round(meta.width * 0.8);
  ok(
    "the maskable logo stays inside the 80% safe zone",
    span > 0 && span <= safe,
  );
}

// The Next.js app gets the same icons.
for (const [rel] of EXPECTED_ICONS) {
  const mirror = rel.replace(/^icons\//, "public/icons/");
  ok(
    `public/icons mirror exists: ${path.basename(mirror)}`,
    exists(mirror) && readBin(mirror).equals(readBin(rel)),
  );
}

// ============================================================
// 3. The favicon
// ============================================================
section("favicon");
ok("favicon.ico exists at the root", exists("favicon.ico"));
if (exists("favicon.ico")) {
  const ico = readBin("favicon.ico");
  const isIco = ico.readUInt16LE(0) === 0 && ico.readUInt16LE(2) === 1;
  const count = ico.readUInt16LE(4);
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const at = 6 + 16 * i;
    sizes.push(ico[at] || 256);
  }
  ok(
    "favicon.ico is a valid multi-size icon container",
    isIco && count >= 2 && sizes.includes(16) && sizes.includes(32),
  );
  ok(
    "app/favicon.ico matches the brand favicon",
    exists("app/favicon.ico") && readBin("app/favicon.ico").equals(ico),
  );
  ok(
    "public/favicon.ico matches the brand favicon",
    exists("public/favicon.ico") && readBin("public/favicon.ico").equals(ico),
  );
}

// ============================================================
// 4. The service worker
// ============================================================
section("service worker");
ok("sw.js exists at the root", exists("sw.js"));
ok(
  "public/sw.js mirrors the root worker",
  exists("public/sw.js") && read("public/sw.js") === read("sw.js"),
);

const SW = exists("sw.js") ? read("sw.js") : "";
ok("the worker handles install", /addEventListener\(\s*"install"/.test(SW));
ok("the worker handles activate", /addEventListener\(\s*"activate"/.test(SW));
ok("the worker handles fetch", /addEventListener\(\s*"fetch"/.test(SW));
ok(
  "the worker pre-caches the app shell",
  /SHELL_ASSETS/.test(SW) && /caches\.open/.test(SW) && /cache\.add|cache\.put/.test(SW),
);
ok(
  "the landing logo is pre-cached and served network-first",
  /const VERSION = "csda-v4"/.test(SW) &&
    /const LOGO_PATH = "\/art\/termlogo2027\.png"/.test(SW) &&
    /SHELL_ASSETS[\s\S]*?LOGO_PATH/.test(SW) &&
    /url\.pathname === LOGO_PATH[\s\S]*?handleLogo\(request\)/.test(SW) &&
    /async function handleLogo\(request\)[\s\S]*?fetch\(request,\s*\{\s*cache:\s*"no-cache"\s*\}\)/.test(SW) &&
    /runtimeCache\.match\(request\)[\s\S]*?shellCache\.match\(request\)/.test(SW),
);
ok(
  "the worker never intercepts a non-GET request",
  /request\.method\s*!==\s*"GET"/.test(SW),
);
ok(
  "the worker never intercepts a cross-origin request",
  /url\.origin\s*!==\s*self\.location\.origin/.test(SW),
);
ok(
  "the worker explicitly lists the live API routes",
  /\/api\/pool/.test(SW) && /\/api\/enroll/.test(SW),
);
ok(
  "the worker bypasses the live API routes before any caching",
  /isApiRequest/.test(SW) &&
    /if\s*\(\s*isApiRequest\(url\.pathname\)\s*\)\s*return;/.test(SW),
);
ok(
  "the API bypass also covers every other /api/ route",
  /indexOf\("\/api\/"\)\s*===\s*0/.test(SW),
);
ok(
  "the worker falls back to the cached shell when offline",
  /handleNavigation/.test(SW) && /cache\.match\("\/index\.html"\)/.test(SW),
);
ok("the worker ships an offline fallback page", /OFFLINE_FALLBACK/.test(SW));

// ============================================================
// 5. The install metadata in index.html
// ============================================================
section("index.html — install metadata");
const HTML = read("index.html");
ok(
  "the page links the manifest",
  /<link[^>]+rel="manifest"[^>]+href="\/manifest\.webmanifest"/.test(HTML),
);
ok(
  "the page links the favicon",
  /<link[^>]+rel="icon"[^>]+href="\/favicon\.ico"/.test(HTML),
);
ok(
  "the page links the Apple touch icon",
  /<link[^>]+rel="apple-touch-icon"[^>]+href="\/icons\/apple-touch-icon\.png"/.test(HTML),
);
ok("the page declares a theme colour", /<meta[^>]+name="theme-color"/.test(HTML));
ok(
  "the page declares the web-app title",
  /<meta[^>]+name="apple-mobile-web-app-title"[^>]+content="CSDA 2027"/.test(HTML),
);
ok(
  "the page opts into standalone display on iOS and Android",
  /<meta[^>]+name="apple-mobile-web-app-capable"[^>]+content="yes"/.test(HTML) &&
    /<meta[^>]+name="mobile-web-app-capable"[^>]+content="yes"/.test(HTML),
);
ok(
  "the page declares an application name",
  /<meta[^>]+name="application-name"[^>]+content="CSDA 2027"/.test(HTML),
);

// ============================================================
// 6. The install flow in index.html
// ============================================================
section("index.html — install flow");
ok(
  "the prompt event is captured in the head, before the app script",
  HTML.indexOf('"beforeinstallprompt"') < HTML.indexOf("function initPWA()"),
);
ok(
  "the captured event is retained for the install button",
  /window\.__csdaInstallPrompt\s*=\s*e/.test(HTML),
);
ok(
  "the browser's mini-infobar is suppressed",
  /beforeinstallprompt[\s\S]{0,200}?preventDefault\(\)/.test(HTML),
);
ok(
  "the service worker is registered",
  /navigator\.serviceWorker\.register\(\s*PWA_SW_URL\s*\)/.test(HTML) &&
    /PWA_SW_URL\s*=\s*"\/sw\.js"/.test(HTML),
);
ok(
  "prompt() is called directly from the click, before any await",
  /function installApp\(\)\{[\s\S]{0,700}?evt\.prompt\(\)/.test(HTML) &&
    !/function installApp\(\)\{[\s\S]{0,700}?await[\s\S]{0,120}?evt\.prompt\(\)/.test(
      HTML,
    ),
);
ok(
  "the prompt event is consumed (one prompt only)",
  /pwaPrompt=null; window\.__csdaInstallPrompt=null;/.test(HTML),
);
ok(
  "the outcome of the prompt is handled",
  /choice\.outcome==="accepted"|res\.outcome==="accepted"/.test(HTML),
);
ok(
  "the appinstalled event is handled",
  /addEventListener\(\s*"appinstalled"/.test(HTML),
);
ok(
  "the installed state is detected from the display mode",
  /\(display-mode: standalone\)/.test(HTML),
);
ok(
  "the installed state is detected from navigator.standalone",
  /navigator\.standalone\s*===\s*true/.test(HTML),
);
ok(
  "iOS users get the Share → Add to Home Screen route",
  /Add to Home Screen/.test(HTML) && /Share/.test(HTML),
);
ok(
  "the guide sheet offers the Chrome install route too",
  /Install page as app/.test(HTML),
);
ok(
  "the install control is its own corner button in the utility stack",
  /\.util-stack\{[^}]*display:flex;flex-direction:column/.test(HTML) &&
    /stack\.appendChild\(installBtn\)/.test(HTML),
);
ok(
  "the install button is hidden until the app can offer an install",
  /className="corner-btn util-btn hidden"; installBtn\.id="install-btn"/.test(HTML),
);
ok(
  "the install nudge recurs every three minutes and auto-hides",
  /INSTALL_NUDGE_INTERVAL=180000/.test(HTML) &&
    /INSTALL_NUDGE_DURATION=12000/.test(HTML) &&
    /function scheduleInstallNudge\(\)[\s\S]*?tick\(\)/.test(HTML),
);
ok(
  "the floating install nudge reuses the existing install flow",
  /class="install-nudge-action">Install app/.test(HTML) &&
    /nudge\.querySelector\("\.install-nudge-action"\)\.onclick=\(\)=>\{ hideInstallNudge\(\); installApp\(\); \}/.test(HTML),
);

// The install control must not disturb the existing chrome contracts.
ok(
  "the utility stack pins Install, Theme and Fullscreen bottom-right",
  /\.util-stack\{[^}]*bottom:20px;right:20px/.test(HTML) &&
    /stack\.appendChild\(installBtn\)[\s\S]{0,900}?stack\.appendChild\(themeBtn\)[\s\S]{0,900}?stack\.appendChild\(fsBtn\)/.test(HTML),
);

// ============================================================
// 7. The Next.js app
// ============================================================
section("Next.js app");
const HOME = read("components/screens/home.tsx");
ok(
  "the Next.js landing uses the static full-color logo",
  /src="\/art\/termlogo2027\.png"/.test(HOME) &&
    /alt="Cordillera School of Digital Arts 2027 Term Classes"/.test(HOME) &&
    !/logoForBackground|updateLogoContrast|MutationObserver/.test(HOME) &&
    /decoding="async"/.test(HOME) &&
    /fetchPriority="high"/.test(HOME) &&
      /className="block h-auto w-full bg-transparent drop-shadow-/.test(HOME) &&
    !/<h1\b/.test(HOME) &&
    !/\{school\.edition\}/.test(HOME),
);
ok(
  "the Next.js landing shows a width-matched text fallback if the logo fails",
  /onError=\{\(\) => setLogoLoadFailed\(true\)\}/.test(HOME) &&
    /CSDA 2027 TERM CLASSES/.test(HOME) &&
      /aspect-\[1471\/459\] w-full/.test(HOME),
);
ok(
  "the Next.js early-bird announcement displays its deadline",
    /formatDateLong\(earlyBirdUntilOf\(earlyBird\)\)/.test(HOME) &&
      /formatDateLong\(nextWindow\.closesOn\)/.test(HOME),
);
ok(
    "the Next.js hero fills the viewport with responsive artwork and directional scrims",
    /h-\[100dvh\].*overflow-hidden/.test(HOME) &&
      /from-\[#12100E\]\/95 via-\[#12100E\]\/65 to-\[#12100E\]\/25 md:bg-gradient-to-r md:from-\[#12100E\]\/92 md:via-\[#12100E\]\/68 md:to-transparent/.test(HOME) &&
      /object-\[72%_center\] md:object-\[78%_center\] lg:object-\[72%_center\]/.test(HOME) &&
      /max-w-\[1440px\][^"]*md:px-8[^"]*lg:px-14/.test(HOME),
);
ok(
    "the hero has full-width paired CTAs and a four-column countdown",
    /grid w-full grid-cols-2 gap-3/.test(HOME) &&
      /grid w-full grid-cols-4 gap-2/.test(HOME) &&
      /label: "Days"[\s\S]*label: "Hours"[\s\S]*label: "Minutes"[\s\S]*label: "Seconds"/.test(HOME),
);
ok(
    "the home tab navigation and copyright footer overlay the hero responsively",
    /<TabBar active=\{screen\} onNavigate=\{navigate\} overlay=\{isHome\}/.test(
      read("components/app-shell.tsx"),
    ) &&
      /md:left-8 md:right-auto md:w-auto md:px-0 md:text-left lg:left-14/.test(
        read("components/app-shell.tsx"),
      ) &&
      /absolute inset-x-0 top-3 z-30 border-0 bg-transparent md:hidden/.test(
        read("components/tab-bar.tsx"),
      ),
);
ok(
  "logo-variant preload links are removed",
  !/<link rel="preload"[^>]+as="image"/.test(read("app/layout.tsx")),
);
ok("app/manifest.ts exists", exists("app/manifest.ts"));
if (exists("app/manifest.ts")) {
  const m = read("app/manifest.ts");
  ok(
    "the Next.js manifest declares the same icons",
    /icon-192\.png/.test(m) &&
      /icon-512\.png/.test(m) &&
      /icon-maskable-512\.png/.test(m) &&
      /apple-touch-icon\.png/.test(m),
  );
  ok(
    "the Next.js manifest is standalone and scoped to the root",
    /display:\s*"standalone"/.test(m) && /scope:\s*"\/"/.test(m),
  );
}

const LAYOUT = read("app/layout.tsx");
ok(
  "the layout links the manifest",
  /manifest:\s*"\/manifest\.webmanifest"/.test(LAYOUT),
);
ok(
  "the layout declares the Apple web-app metadata",
  /appleWebApp:\s*\{[\s\S]{0,200}?capable:\s*true/.test(LAYOUT),
);
ok(
  "the layout declares the app icons",
  /icons:\s*\{[\s\S]{0,300}?apple:\s*\[/.test(LAYOUT),
);
ok(
  "the layout exports a viewport theme colour",
  /export const viewport[\s\S]{0,600}?themeColor/.test(LAYOUT),
);

ok("components/pwa-install.tsx exists", exists("components/pwa-install.tsx"));
if (exists("components/pwa-install.tsx")) {
  const C = read("components/pwa-install.tsx");
  ok(
    "the Next.js install control registers the worker",
    /navigator\.serviceWorker\.register\(\s*SW_URL\s*\)/.test(C) &&
      /SW_URL\s*=\s*"\/sw\.js"/.test(C),
  );
  ok(
    "the Next.js install control captures the prompt event",
    /addEventListener\(\s*"beforeinstallprompt"/.test(C) &&
      /preventDefault\(\)/.test(C),
  );
  ok(
    "the Next.js install control calls prompt() from the click",
    /event\.prompt\(\)/.test(C),
  );
  ok(
    "the Next.js install control handles appinstalled",
    /addEventListener\(\s*"appinstalled"/.test(C),
  );
  ok(
    "the Next.js install control detects the installed state",
    /\(display-mode: standalone\)/.test(C),
  );
  ok(
    "the Next.js install control explains the iOS route",
    /Add to Home Screen/.test(C),
  );
  ok(
    "the Next.js install nudge recurs and auto-hides",
    /INSTALL_NUDGE_INTERVAL\s*=\s*3\s*\*\s*60\s*\*\s*1000/.test(C) &&
      /INSTALL_NUDGE_DURATION\s*=\s*12\s*\*\s*1000/.test(C) &&
      /setNudgeVisible\(true\)/.test(C),
  );
  ok(
    "the Next.js install nudge button reuses the user-gesture install flow",
    /Install app/.test(C) && /onClick=\{handleInstall\}/.test(C),
  );
}
ok(
  "the app shell renders the install control",
  /<PwaInstall \/>/.test(read("components/app-shell.tsx")),
);

// ============================================================
// 8. Runtime — the install flow in the browser
// ============================================================
section("runtime — the install flow");

const vc = new VirtualConsole();
vc.on("jsdomError", () => {});
const dom = new JSDOM(HTML, {
  runScripts: "dangerously",
  pretendToBeVisual: true,
  url: "http://localhost/",
  virtualConsole: vc,
  beforeParse(win) {
    win.scrollTo = () => {};
    win.fetch = () =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) });
    win.localStorage = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
    win.matchMedia = () => ({
      matches: false,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
    });
    win.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    // A browser with service workers — jsdom has none by default.
    Object.defineProperty(win.navigator, "serviceWorker", {
      configurable: true,
      value: { register: () => Promise.resolve({}) },
    });
  },
});
const win = dom.window;
const doc = win.document;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(200);

ok(
  "the install button exists in the chrome cluster",
  !!doc.querySelector("#install-btn"),
);
ok(
  "the install button starts hidden (no install offered yet)",
  doc.querySelector("#install-btn")?.classList.contains("hidden"),
);
ok(
  "the install button is not inside the app shell",
  !doc.querySelector("#app #install-btn"),
);
ok(
  "the install button is not a CTA (it cannot be confused with 'Enroll now')",
  !doc.querySelector("#install-btn.cta-box"),
);
ok(
  "the landing CTA is still 'Enroll now'",
  /^Enroll now/.test((doc.querySelector(".hero-text .cta-box")?.textContent || "").trim()),
);

// Fire the browser's install prompt.
let promptCalls = 0;
const installEvent = new win.Event("beforeinstallprompt", { cancelable: true });
installEvent.prompt = () => {
  promptCalls++;
  return Promise.resolve();
};
installEvent.userChoice = Promise.resolve({ outcome: "accepted" });
win.dispatchEvent(installEvent);
await sleep(50);

ok(
  "the prompt event is captured and retained",
  !!win.__csdaInstallPrompt,
);
ok(
  "the install button appears once the app can be installed",
  !doc.querySelector("#install-btn")?.classList.contains("hidden"),
);
win.showInstallNudge();
const installNudge = doc.querySelector(".install-nudge");
ok(
  "the floating install nudge appears when requested",
  !!installNudge?.classList.contains("show") &&
    installNudge?.textContent.includes("Install app"),
);
installNudge?.querySelector(".install-nudge-close")?.click();
ok(
  "the floating install nudge can be dismissed",
  !installNudge?.classList.contains("show"),
);

// Click it — prompt() must be called directly, inside the gesture.
doc.querySelector("#install-btn").click();
await sleep(50);
ok("clicking the button calls prompt() exactly once", promptCalls === 1);
ok(
  "the prompt event is cleared after use",
  win.__csdaInstallPrompt === null,
);
ok(
  "an accepted install hides the button",
  doc.querySelector("#install-btn")?.classList.contains("hidden"),
);
ok(
  "an accepted install also hides the floating nudge",
  !doc.querySelector(".install-nudge.show"),
);
ok(
  "the installed state is marked on the document",
  doc.documentElement.getAttribute("data-pwa") === "installed",
);

// A second click must not reuse the (spent) event.
doc.querySelector("#install-btn").click();
await sleep(50);
ok("the spent event is never reused", promptCalls === 1);

// The manual route — the guide sheet.
const win2 = new JSDOM(HTML, {
  runScripts: "dangerously",
  pretendToBeVisual: true,
  url: "http://localhost/",
  virtualConsole: vc,
  beforeParse(w) {
    w.scrollTo = () => {};
    w.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    w.localStorage = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
    w.matchMedia = () => ({
      matches: false,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
    });
    w.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    Object.defineProperty(w.navigator, "serviceWorker", {
      configurable: true,
      value: { register: () => Promise.resolve({}) },
    });
    // An iPhone: the guide must explain Share → Add to Home Screen.
    Object.defineProperty(w.navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    });
  },
});
const win2doc = win2.window.document;
await sleep(200);
const iosBtn = win2doc.querySelector("#install-btn");
ok("iOS Safari is offered the install route", !!iosBtn && !iosBtn.classList.contains("hidden"));
if (iosBtn) {
  win2.window.showInstallNudge();
  win2doc.querySelector(".install-nudge-action")?.click();
  await sleep(50);
  const sheet = win2doc.querySelector(".install-pop");
  ok("the floating nudge opens the install guide", !!sheet);
  ok(
    "the guide sheet explains Share → Add to Home Screen",
    /Add to Home Screen/.test(sheet?.textContent || "") &&
      /Share/.test(sheet?.textContent || ""),
  );
  ok(
    "the guide sheet is dismissible",
    !!sheet?.querySelector(".pop-x"),
  );
}

console.log(`\n${pass}/${pass + fail} PWA checks passed`);
process.exit(fail === 0 ? 0 : 1);
