import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_REPOSITORY_OWNER || "zfrnaa";
const TOKEN = process.env.GITHUB_TOKEN || "";
const OUT_DIR = path.resolve(process.cwd(), "dist");

fs.mkdirSync(OUT_DIR, { recursive: true });

const THEMES = {
  dark: {
    bg: "#0d1117",
    bar: "#0a0e14",
    surface: "#0b0f15",
    surface2: "#11161f",
    rowActive: "#141b26",
    kbdBg: "#161b22",
    border: "#21262d",
    borderStrong: "#30363d",
    text: "#f0f6fc",
    muted: "#b1bac4",
    subtle: "#8b949e",
    accent: "#f59e0b",
    accentInk: "#0d1117",
    info: "#38bdf8",
    ok: "#3fb950",
    waveMid: "#b45309",
    waveLow: "#21262d",
  },
  light: {
    bg: "#ffffff",
    bar: "#f3f5f8",
    surface: "#f6f8fa",
    surface2: "#eef1f5",
    rowActive: "#eef4fc",
    kbdBg: "#ffffff",
    border: "#d0d7de",
    borderStrong: "#bfc7d0",
    text: "#1f2328",
    muted: "#424a53",
    subtle: "#59636e",
    accent: "#d97706",
    accentInk: "#ffffff",
    info: "#0284c7",
    ok: "#1a7f37",
    waveMid: "#f59e0b",
    waveLow: "#d0d7de",
  },
};

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
const FONT_MONO =
  "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

function esc(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function ghFetch(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "zfrnaa-profile-generator",
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(url, { headers });
  if (!res.ok) return null;
  return res.json();
}

async function fetchStats() {
  const fallback = {
    publicRepos: 36,
    mergedPrs: 27,
    issuesCreated: 8,
    starsDeskPilot: 1,
    starsKursus: 7,
    topLangs: [
      { name: "TypeScript", pct: 38.0 },
      { name: "Python", pct: 24.0 },
      { name: "C#", pct: 18.0 },
      { name: "HTML", pct: 12.0 },
      { name: "PowerShell", pct: 8.0 },
    ],
  };
  try {
    const [user, prs, issues, rDesk, rKursus, repos] = await Promise.all([
      ghFetch(`https://api.github.com/users/${USERNAME}`),
      ghFetch(
        `https://api.github.com/search/issues?q=author:${USERNAME}+type:pr+is:merged`
      ),
      ghFetch(
        `https://api.github.com/search/issues?q=author:${USERNAME}+type:issue`
      ),
      ghFetch(`https://api.github.com/repos/${USERNAME}/deskpilot-agent`),
      ghFetch(`https://api.github.com/repos/${USERNAME}/kursus-git-github`),
      ghFetch(
        `https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`
      ),
    ]);

    let topLangs = fallback.topLangs;
    if (Array.isArray(repos) && repos.length > 0) {
      const recentOwned = repos
        .filter((r) => !r.fork)
        .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
        .slice(0, 15);
      const langMaps = await Promise.all(
        recentOwned.map((r) =>
          ghFetch(`https://api.github.com/repos/${USERNAME}/${r.name}/languages`)
        )
      );
      const totals = new Map();
      for (const m of langMaps) {
        if (!m || typeof m !== "object") continue;
        for (const [lang, bytes] of Object.entries(m)) {
          if (typeof bytes !== "number") continue;
          totals.set(lang, (totals.get(lang) || 0) + bytes);
        }
      }
      const sorted = [...totals.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
      const totalBytes = sorted.reduce((acc, [, v]) => acc + v, 0);
      if (totalBytes > 0) {
        topLangs = sorted.map(([name, v]) => ({
          name,
          pct: Math.round((v / totalBytes) * 1000) / 10,
        }));
      }
    }

    return {
      publicRepos: user?.public_repos ?? fallback.publicRepos,
      mergedPrs: prs?.total_count ?? fallback.mergedPrs,
      issuesCreated: issues?.total_count ?? fallback.issuesCreated,
      starsDeskPilot: rDesk?.stargazers_count ?? fallback.starsDeskPilot,
      starsKursus: rKursus?.stargazers_count ?? fallback.starsKursus,
      topLangs,
    };
  } catch {
    return fallback;
  }
}

function buildKLSkyline(t) {
  const cols = 144;
  const rows = 15;
  const cellW = 6;
  const cellH = 8.5;
  const ox = 18;
  const oy = 32;

  const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  function sampleSkyline(x, y) {
    const fb = rows - 1 - y;
    // 1. Merdeka 118 (cols 23..33)
    if (x === 28 && fb <= 14) return fb >= 12 ? 2 : 1;
    if (x >= 26 && x <= 30 && fb <= 10) return x === 28 && fb % 2 === 0 ? 2 : 1;
    if (x >= 24 && x <= 32 && fb <= 7) return 1;
    if (x >= 23 && x <= 33 && fb <= 4) return 1;

    // 2. KL Tower / Menara KL (cols 50..56)
    if (x === 53 && fb <= 13) return fb >= 11 ? 2 : 1;
    if (x >= 51 && x <= 55 && fb >= 7 && fb <= 9) return fb === 8 ? 2 : 3;
    if (x >= 52 && x <= 54 && fb <= 6) return 1;

    // 3. Petronas Twin Towers + Iconic Skybridge & V-Legs (centers 76 & 94)
    for (const cx of [76, 94]) {
      const dx = Math.abs(x - cx);
      if (dx === 0 && fb <= 14) return fb >= 12 ? 2 : 1;
      if (dx <= 1 && fb <= 11) return fb === 11 ? 2 : 1;
      if (dx <= 2 && fb <= 9) return dx === 0 && fb % 3 === 0 ? 2 : 1;
      if (dx <= 3 && fb <= 6) return 1;
    }
    if (x >= 80 && x <= 90 && fb === 6) return x % 2 === 0 ? 2 : 3;
    if ((x === 82 || x === 88) && fb === 5) return 3;
    if ((x === 81 || x === 89) && fb === 4) return 3;

    // 4. Exchange 106 / TRX (cols 115..123) — amber crown + all-blue shaft
    if (x >= 117 && x <= 121 && fb >= 10 && fb <= 11) return 2;
    if (x >= 116 && x <= 122 && fb <= 9) return 3;

    // 5. Mid-rise KL urban blocks
    const blocks = [
      [3, 9, 4], [11, 16, 6], [18, 21, 3], [36, 41, 5], [43, 47, 3],
      [59, 64, 5], [66, 70, 4], [100, 105, 5], [107, 112, 4],
      [126, 131, 5], [134, 139, 4], [141, 143, 2],
    ];
    for (const [x1, x2, h] of blocks) {
      if (x >= x1 && x <= x2 && fb <= h) {
        return fb === h && (x + h) % 4 === 0 ? 2 : 1;
      }
    }
    return fb === 0 ? 1 : 0;
  }

  const rects = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const k = sampleSkyline(x, y);
      const b = bayer[y % 4][x % 4];
      if (k === 2) {
        const cls = (x + y) % 3 === 0 ? "tw1" : (x + y) % 3 === 1 ? "tw2" : "tw3";
        rects.push(
          `<rect class="${cls}" x="${ox + x * cellW}" y="${oy + y * cellH}" width="4.6" height="6.8" fill="${t.accent}"/>`
        );
      } else if (k === 3) {
        const isExchange = x >= 116 && x <= 122;
        const op = isExchange ? (y < 8 ? "0.92" : y < 11 ? "0.72" : "0.52") : "0.90";
        const cls = isExchange && (x + y) % 4 === 0 ? ` class="tw2"` : "";
        rects.push(
          `<rect${cls} x="${ox + x * cellW}" y="${oy + y * cellH}" width="4.6" height="6.8" fill="${t.info}" opacity="${op}"/>`
        );
      } else if (k === 1) {
        const isBlueGlass =
          (x >= 73 && x <= 97 && y >= 4 && (x + y) % 3 === 0) ||
          (x >= 24 && x <= 32 && y >= 6 && (x + y) % 3 === 1) ||
          (y > 6 && b < 3);
        const f = isBlueGlass ? t.info : y > 5 && b === 4 ? t.waveMid : t.text;
        const op = isBlueGlass
          ? y < 8 ? "0.72" : "0.42"
          : f === t.text
          ? y < 6 ? "0.78" : "0.46"
          : "0.80";
        const cls = isBlueGlass && (x + y) % 5 === 0 ? ` class="tw2"` : "";
        rects.push(
          `<rect${cls} x="${ox + x * cellW}" y="${oy + y * cellH}" width="4.6" height="6.8" fill="${f}" opacity="${op}"/>`
        );
      } else if (Math.max(0, (y - 5) / 10) * 14 > b) {
        rects.push(
          `<rect x="${ox + x * cellW}" y="${oy + y * cellH}" width="4.6" height="6.8" fill="${t.waveLow}"/>`
        );
      }
    }
  }
  return rects.join("");
}

function renderKeycap(t, x, y, w, label, variant = "default") {
  if (variant === "active") {
    return `<g>
      <rect x="${x}" y="${y + 1.5}" width="${w}" height="24" rx="5" fill="#000000" opacity="0.35"/>
      <rect x="${x}" y="${y}" width="${w}" height="24" rx="5" fill="${t.accent}"/>
      <text x="${x + w / 2}" y="${y + 16}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${t.accentInk}">${esc(label)}</text>
    </g>`;
  }
  if (variant === "muted") {
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="24" rx="5" fill="none" stroke="${t.border}"/>
      <text x="${x + w / 2}" y="${y + 16}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" fill="${t.subtle}">${esc(label)}</text>
    </g>`;
  }
  return `<g>
    <rect x="${x}" y="${y + 1.5}" width="${w}" height="24" rx="5" fill="${t.borderStrong}"/>
    <rect x="${x}" y="${y}" width="${w}" height="24" rx="5" fill="${t.kbdBg}" stroke="${t.borderStrong}"/>
    <text x="${x + w / 2}" y="${y + 16}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11.5" font-weight="600" fill="${t.muted}">${esc(label)}</text>
  </g>`;
}

function renderHero(t, stats) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="278" viewBox="0 0 720 278" role="img" aria-label="Rann (@zfrnaa) — AI Product Engineer and UI/UX Designer">
  <style>
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
    @keyframes blink { 0%, 50% { opacity: 1; } 51%, 100% { opacity: 0; } }
    @keyframes tw { 0%, 100% { opacity: 1; } 50% { opacity: 0.22; } }
    @keyframes beamL { 0%, 100% { transform: rotate(-26deg); } 50% { transform: rotate(22deg); } }
    @keyframes beamR { 0%, 100% { transform: rotate(24deg); } 50% { transform: rotate(-22deg); } }
    .beacon { animation: pulse 2s ease-in-out infinite; }
    .caret { animation: blink 1.1s steps(1) infinite; }
    .tw1 { animation: tw 3.4s ease-in-out infinite; }
    .tw2 { animation: tw 4.6s ease-in-out 1.1s infinite; }
    .tw3 { animation: tw 5.6s ease-in-out 2.2s infinite; }
    .bl { transform-origin: 260px 162px; animation: beamL 6.4s ease-in-out infinite; }
    .br { transform-origin: 640px 162px; animation: beamR 7.6s ease-in-out infinite; }
  </style>
  <defs>
    <clipPath id="winClip"><rect x="0.5" y="0.5" width="719" height="277" rx="10"/></clipPath>
    <clipPath id="skyClip"><rect x="1" y="56" width="718" height="162"/></clipPath>
    <linearGradient id="beamAmber" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="beamBlue" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="${t.info}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${t.info}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="nameSweep" x1="-100%" y1="0%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="${t.text}"/>
      <stop offset="35%" stop-color="${t.accent}"/>
      <stop offset="65%" stop-color="${t.info}"/>
      <stop offset="100%" stop-color="${t.text}"/>
      <animate attributeName="x1" values="-120%;120%" dur="4.2s" repeatCount="indefinite"/>
      <animate attributeName="x2" values="-20%;220%" dur="4.2s" repeatCount="indefinite"/>
    </linearGradient>
  </defs>

  <g clip-path="url(#winClip)">
    <!-- 1. Command Input Bar -->
    <rect x="0" y="0" width="720" height="56" fill="${t.bar}"/>
    <text x="18" y="34" font-family="${FONT_MONO}" font-size="18" font-weight="800" fill="${t.accent}">&gt;</text>
    <text x="38" y="35" font-family="${FONT_SANS}" font-size="21" font-weight="800" fill="url(#nameSweep)" letter-spacing="-0.5">Rann</text>
    <text x="98" y="34" font-family="${FONT_SANS}" font-size="15.5" font-weight="600" fill="${t.subtle}">— <tspan fill="${t.accent}" font-weight="700">AI Product Engineer</tspan> · <tspan fill="${t.info}" font-weight="700">UI/UX Designer</tspan></text>
    <rect class="caret" x="406" y="18" width="2.5" height="20" fill="${t.accent}"/>
    ${renderKeycap(t, 560, 16, 142, "Malaysia · MYT +08")}
    <line x1="0" y1="56" x2="720" y2="56" stroke="${t.border}"/>

    <!-- 2. Full-Width KL Skyline -->
    <rect x="0" y="56" width="720" height="162" fill="${t.bg}"/>
    <g clip-path="url(#skyClip)">
      <svg x="0" y="56" width="720" height="162" viewBox="0 0 900 162" preserveAspectRatio="xMidYMax meet">
        <polygon class="bl" points="252,162 268,162 345,-25 175,-25" fill="url(#beamAmber)"/>
        <polygon class="br" points="632,162 648,162 725,-25 555,-25" fill="url(#beamBlue)"/>
        ${buildKLSkyline(t)}
      </svg>
    </g>
    <text x="18" y="76" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}" letter-spacing="0.4">zfrnaa <tspan class="beacon" fill="${t.accent}" font-weight="700">■</tspan><tspan fill="${t.accent}" font-weight="700"> SHIPPING</tspan></text>
    <text x="702" y="76" text-anchor="end" font-family="${FONT_MONO}" font-size="12" fill="${t.subtle}">Kuala Lumpur</text>
    <line x1="0" y1="218" x2="720" y2="218" stroke="${t.border}"/>

    <!-- 3. Mission & Live Telemetry Bar -->
    <rect x="0" y="218" width="720" height="60" fill="${t.surface}"/>
    <text x="18" y="244" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${t.subtle}" letter-spacing="0.6">MISSION</text>
    <text x="80" y="244" font-family="${FONT_SANS}" font-size="13.5" font-weight="500" fill="${t.text}">Building cross-platform apps with .NET &amp; One</text>
    <text x="18" y="264" font-family="${FONT_SANS}" font-size="12.5" fill="${t.muted}">Code and UI for love — Open to Engineering &amp; Design roles</text>

    <text x="702" y="244" text-anchor="end" font-family="${FONT_MONO}" font-size="13" fill="${t.muted}">
      <tspan fill="${t.text}" font-weight="700">${esc(stats.publicRepos)}</tspan> repos · <tspan fill="${t.accent}" font-weight="700">${esc(stats.mergedPrs)}+</tspan> PRs · <tspan fill="${t.info}" font-weight="700">${esc(stats.issuesCreated)}</tspan> issues
    </text>
    <text x="702" y="264" text-anchor="end" font-family="${FONT_MONO}" font-size="11.5" fill="${t.subtle}">LazyVim · Win11 · Agents</text>
  </g>
  <rect x="0.5" y="0.5" width="719" height="277" rx="10" fill="none" stroke="${t.borderStrong}"/>
</svg>`;
}

function renderWorkRow(t, item, isLast) {
  const h = isLast ? 84 : 74;
  const bg = item.active ? t.rowActive : t.surface;
  const stroke = item.active ? t.borderStrong : t.border;
  const dotFill = item.dot === "accent" ? t.accent : item.dot === "info" ? t.info : t.subtle;
  const keyW = item.keyVariant === "muted" ? 86 : item.keyVariant === "active" ? 74 : 42;
  const keyX = 692 - keyW;
  const metaX = keyX - 12;

  const outerPath = isLast
    ? `<path d="M 0.5 0 L 0.5 ${h - 10.5} Q 0.5 ${h - 0.5} 10.5 ${h - 0.5} L 709.5 ${h - 0.5} Q 719.5 ${h - 0.5} 719.5 ${h - 10.5} L 719.5 0" fill="${t.bg}" stroke="${t.borderStrong}"/>`
    : `<rect x="0.5" y="0" width="719" height="${h}" fill="${t.bg}"/>
  <line x1="0.5" y1="0" x2="0.5" y2="${h}" stroke="${t.borderStrong}"/>
  <line x1="719.5" y1="0" x2="719.5" y2="${h}" stroke="${t.borderStrong}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="${h}" viewBox="0 0 720 ${h}" role="img" aria-label="${esc(item.title)}">
  ${outerPath}
  <rect x="12" y="4" width="696" height="66" rx="7" fill="${bg}" stroke="${stroke}"/>
  <rect x="26" y="21" width="8" height="8" rx="2" fill="${dotFill}"/>
  <text x="43" y="30" font-family="${FONT_SANS}" font-size="16" font-weight="700" fill="${t.text}" letter-spacing="-0.2">${esc(item.title)}</text>
  <text x="${metaX}" y="29" text-anchor="end" font-family="${FONT_MONO}" font-size="12" fill="${t.info}" font-weight="600">${esc(item.stack)}${
    item.stars ? `<tspan fill="${t.subtle}"> · </tspan><tspan fill="${t.accent}" font-weight="700">★ ${esc(item.stars)}</tspan>` : ""
  }</text>
  ${renderKeycap(t, keyX, 13, keyW, item.keyLabel, item.keyVariant)}
  <text x="43" y="55" font-family="${FONT_SANS}" font-size="13.5" fill="${t.muted}">${esc(item.desc)}</text>
</svg>`;
}

const OSS_ITEMS = [
  {
    id: "look",
    repo: "kunkka19xx/look",
    pr: "feat(gpui): inline preview actions & Run as administrator (Ctrl+Shift+Enter)",
  },
  {
    id: "lookbook",
    repo: "kunkka19xx/lookbook",
    pr: "feat(timezone): add Windows support and clock mode to bin/timezone",
  },
  {
    id: "pasarmalam",
    repo: "muazhazali/caripasarmalam",
    pr: "PasarMalam.app — map UX, direction chooser & navigation for 1,000+ Malaysian night markets",
  },
  {
    id: "skills-icons",
    repo: "syvixor/skills-icons",
    pr: "docs: add Bahasa Melayu (Malay) translation for community documentation",
  },
];

function renderOssRow(t, r, isLast) {
  const h = isLast ? 78 : 68;
  const outerPath = isLast
    ? `<path d="M 0.5 0 L 0.5 ${h - 10.5} Q 0.5 ${h - 0.5} 10.5 ${h - 0.5} L 709.5 ${h - 0.5} Q 719.5 ${h - 0.5} 719.5 ${h - 10.5} L 719.5 0" fill="${t.bg}" stroke="${t.borderStrong}"/>`
    : `<rect x="0.5" y="0" width="719" height="${h}" fill="${t.bg}"/>
  <line x1="0.5" y1="0" x2="0.5" y2="${h}" stroke="${t.borderStrong}"/>
  <line x1="719.5" y1="0" x2="719.5" y2="${h}" stroke="${t.borderStrong}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="${h}" viewBox="0 0 720 ${h}" role="img" aria-label="${esc(r.repo)} — ${esc(r.pr)}">
  ${outerPath}
  <rect x="12" y="4" width="696" height="60" rx="7" fill="${t.surface}" stroke="${t.border}"/>
  <text x="26" y="28" font-family="${FONT_MONO}" font-size="14.5" font-weight="700" fill="${t.text}">${esc(r.repo)} <tspan fill="${t.accent}">↗</tspan></text>
  ${renderKeycap(t, 658, 12, 34, "↵")}
  <text x="26" y="51" font-family="${FONT_SANS}" font-size="13.5" fill="${t.muted}">${esc(r.pr)}</text>
</svg>`;
}

function renderTopLangs(t, topLangs) {
  const palette = [t.accent, t.info, t.ok, t.muted, t.subtle];
  const barX = 18;
  const barW = 684;
  const gap = 3;
  const usableW = barW - gap * (topLangs.length - 1);
  let curX = barX;

  const segments = topLangs
    .map((lang, i) => {
      const w =
        i === topLangs.length - 1
          ? barX + barW - curX
          : Math.max(10, Math.round((lang.pct / 100) * usableW));
      const rect = `<rect x="${curX}" y="44" width="${w}" height="11" rx="2" fill="${palette[i % palette.length]}"/>`;
      curX += w + gap;
      return rect;
    })
    .join("");

  const colW = Math.floor(barW / topLangs.length);
  const legend = topLangs
    .map((lang, i) => {
      const x = barX + i * colW;
      return `<rect x="${x}" y="74" width="9" height="9" rx="2" fill="${palette[i % palette.length]}"/>
      <text x="${x + 15}" y="83" font-family="${FONT_MONO}" font-size="12.5" font-weight="700" fill="${t.text}">${esc(lang.name)}</text>
      <text x="${x + 15}" y="100" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}">${esc(lang.pct)}%</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="118" viewBox="0 0 720 118" role="img" aria-label="Top 5 Languages">
  <style>
    @keyframes barDraw { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes fadeUp { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes sheenSweep {
      0%, 62% { transform: translateX(-180px); }
      100% { transform: translateX(740px); }
    }
    .bar-wrap { transform-origin: 18px 49px; animation: barDraw 750ms cubic-bezier(0.23, 1, 0.32, 1) both; }
    .sheen { animation: sheenSweep 4s ease-in-out 0.6s infinite; }
    .legend-wrap { animation: fadeUp 500ms cubic-bezier(0.23, 1, 0.32, 1) 200ms both; }
  </style>
  <defs>
    <clipPath id="barClip"><rect x="18" y="44" width="684" height="11" rx="2"/></clipPath>
    <linearGradient id="sheenGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="50%" stop-color="#ffffff" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="719" height="117" rx="7" fill="${t.surface}" stroke="${t.border}"/>
  <text x="18" y="27" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.subtle}" letter-spacing="0.6">TOP 5 LANGUAGES</text>
  <text x="702" y="27" text-anchor="end" font-family="${FONT_MONO}" font-size="11.5" fill="${t.muted}">recent repositories · by bytes</text>
  <g class="bar-wrap">${segments}</g>
  <g clip-path="url(#barClip)">
    <rect class="sheen" x="0" y="44" width="160" height="11" fill="url(#sheenGrad)"/>
  </g>
  <g class="legend-wrap">${legend}</g>
</svg>`;
}

function renderSectionHeader(t, title, subtitle) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="44" viewBox="0 0 720 44" role="img" aria-label="${esc(title)}">
  <style>
    @keyframes dotPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    .dot { animation: dotPulse 3.2s ease-in-out infinite; }
  </style>
  <path d="M 0.5 44 L 0.5 10.5 Q 0.5 0.5 10.5 0.5 L 709.5 0.5 Q 719.5 0.5 719.5 10.5 L 719.5 44" fill="${t.bar}" stroke="${t.borderStrong}"/>
  <line x1="1" y1="38" x2="719" y2="38" stroke="${t.border}"/>
  <rect x="1" y="38.5" width="718" height="5.5" fill="${t.bg}"/>
  <rect class="dot" x="16" y="16" width="6" height="6" rx="1" fill="${t.accent}"/>
  <text x="30" y="23" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.text}" letter-spacing="0.9">${esc(title)}</text>
  ${
    subtitle
      ? `<text x="702" y="23" text-anchor="end" font-family="${FONT_MONO}" font-size="11.5" fill="${t.subtle}">${esc(subtitle)}</text>`
      : ""
  }
</svg>`;
}

function renderSystemPanel(t, icons, topLangs) {
  const palette = [t.accent, t.info, t.ok, t.muted, t.subtle];
  const barX = 28;
  const barW = 664;
  const gap = 3;
  const usableW = barW - gap * (topLangs.length - 1);
  let curX = barX;

  const segments = topLangs
    .map((lang, i) => {
      const w =
        i === topLangs.length - 1
          ? barX + barW - curX
          : Math.max(10, Math.round((lang.pct / 100) * usableW));
      const rect = `<rect x="${curX}" y="302" width="${w}" height="11" rx="2" fill="${palette[i % palette.length]}"/>`;
      curX += w + gap;
      return rect;
    })
    .join("");

  const colW = Math.floor(barW / topLangs.length);
  const legend = topLangs
    .map((lang, i) => {
      const x = barX + i * colW;
      return `<rect x="${x}" y="330" width="9" height="9" rx="2" fill="${palette[i % palette.length]}"/>
      <text x="${x + 15}" y="339" font-family="${FONT_MONO}" font-size="12.5" font-weight="700" fill="${t.text}">${esc(lang.name)}</text>
      <text x="${x + 15}" y="356" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}">${esc(lang.pct)}%</text>`;
    })
    .join("");

  const cards = [
    {
      x: 12,
      y: 50,
      title: "LANGUAGES, FRONTEND & AI",
      imgs: [
        icons.langMain ? { href: icons.langMain, x: 84, y: 92, w: 156, h: 36 } : null,
        icons.langchain ? { href: icons.langchain, x: 246, y: 92, w: 36, h: 36 } : null,
      ].filter(Boolean),
    },
    {
      x: 365,
      y: 50,
      title: "CLOUD, DATABASES & DEVOPS",
      imgs: [
        icons.cloud ? { href: icons.cloud, x: 422, y: 92, w: 230, h: 36 } : null,
      ].filter(Boolean),
    },
    {
      x: 12,
      y: 152,
      title: "DESIGN, 3D & PROTOTYPING",
      imgs: [
        icons.designMain ? { href: icons.designMain, x: 102, y: 194, w: 116, h: 36 } : null,
        icons.photoshop ? { href: icons.photoshop, x: 224, y: 194, w: 36, h: 36 } : null,
      ].filter(Boolean),
    },
    {
      x: 365,
      y: 152,
      title: "WORKFLOW & ENVIRONMENT",
      imgs: [
        icons.workflow ? { href: icons.workflow, x: 390, y: 194, w: 294, h: 36 } : null,
      ].filter(Boolean),
    },
  ];

  const stackBody = cards
    .map((c) => {
      const cx = c.x + 171.5;
      const imgs = c.imgs
        .map(
          (im) =>
            `<image href="${im.href}" x="${im.x}" y="${im.y}" width="${im.w}" height="${im.h}" preserveAspectRatio="xMidYMid meet"/>`
        )
        .join("");
      return `<rect x="${c.x}" y="${c.y}" width="343" height="92" rx="7" fill="${t.surface}" stroke="${t.border}"/>
      <text x="${cx}" y="${c.y + 26}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${t.subtle}" letter-spacing="0.8">${esc(c.title)}</text>
      ${imgs}`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="388" viewBox="0 0 720 388" role="img" aria-label="System: Tech Stack and Top 5 Languages">
  <style>
    @keyframes dotPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    @keyframes barDraw { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes sheenSweep { 0%, 62% { transform: translateX(-180px); } 100% { transform: translateX(720px); } }
    .dot { animation: dotPulse 3.2s ease-in-out infinite; }
    .bar-wrap { transform-origin: 28px 307px; animation: barDraw 750ms cubic-bezier(0.23, 1, 0.32, 1) both; }
    .sheen { animation: sheenSweep 4s ease-in-out 0.6s infinite; }
  </style>
  <defs>
    <clipPath id="sysClip"><rect x="0.5" y="0.5" width="719" height="387" rx="10"/></clipPath>
    <clipPath id="barClip"><rect x="28" y="302" width="664" height="11" rx="2"/></clipPath>
    <linearGradient id="sheenGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="50%" stop-color="#ffffff" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#sysClip)">
    <rect x="0" y="0" width="720" height="388" fill="${t.bg}"/>
    <rect x="0" y="0" width="720" height="38" fill="${t.bar}"/>
    <line x1="0" y1="38" x2="720" y2="38" stroke="${t.border}"/>
    <rect class="dot" x="16" y="16" width="6" height="6" rx="1" fill="${t.accent}"/>
    <text x="30" y="23" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.text}" letter-spacing="0.9">SYSTEM · TECH STACK &amp; LANGUAGES</text>
    <text x="702" y="23" text-anchor="end" font-family="${FONT_MONO}" font-size="11.5" fill="${t.subtle}">synced daily</text>

    ${stackBody}

    <rect x="12" y="256" width="696" height="118" rx="7" fill="${t.surface}" stroke="${t.border}"/>
    <text x="28" y="283" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.subtle}" letter-spacing="0.6">TOP 5 LANGUAGES</text>
    <text x="692" y="283" text-anchor="end" font-family="${FONT_MONO}" font-size="11.5" fill="${t.muted}">recent repositories · by bytes</text>
    <g class="bar-wrap">${segments}</g>
    <g clip-path="url(#barClip)">
      <rect class="sheen" x="0" y="302" width="160" height="11" fill="url(#sheenGrad)"/>
    </g>
    ${legend}
  </g>
  <rect x="0.5" y="0.5" width="719" height="387" rx="10" fill="none" stroke="${t.borderStrong}"/>
</svg>`;
}

async function loadSnakeInner(mode) {
  const filename = mode === "dark" ? "github-snake-dark.svg" : "github-snake.svg";
  const localPath = path.join(OUT_DIR, filename);
  let raw = null;
  if (fs.existsSync(localPath)) {
    raw = fs.readFileSync(localPath, "utf8");
  } else {
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${USERNAME}/${USERNAME}/output/${filename}`
      );
      if (res.ok) raw = await res.text();
    } catch {
      raw = null;
    }
  }
  if (!raw) return null;
  const vbMatch = raw.match(/viewBox="([^"]+)"/);
  const viewBox = vbMatch ? vbMatch[1] : "-16 -32 880 192";
  const inner = raw
    .replace(/^[\s\S]*?<svg[^>]*>/i, "")
    .replace(/<\/svg>\s*$/i, "");
  return { viewBox, inner };
}

function renderActivityPanel(t, snake) {
  const snakeNode = snake
    ? `<svg x="12" y="46" width="696" height="154" viewBox="${snake.viewBox}" preserveAspectRatio="xMidYMid meet">${snake.inner}</svg>`
    : `<text x="360" y="130" text-anchor="middle" font-family="${FONT_MONO}" font-size="12" fill="${t.subtle}">Contribution activity syncing…</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="212" viewBox="0 0 720 212" role="img" aria-label="Contribution Activity">
  <style>
    @keyframes dotPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    .dot { animation: dotPulse 3.2s ease-in-out infinite; }
  </style>
  <defs>
    <clipPath id="actClip"><rect x="0.5" y="0.5" width="719" height="211" rx="10"/></clipPath>
  </defs>
  <g clip-path="url(#actClip)">
    <rect x="0" y="0" width="720" height="212" fill="${t.bg}"/>
    <rect x="0" y="0" width="720" height="38" fill="${t.bar}"/>
    <line x1="0" y1="38" x2="720" y2="38" stroke="${t.border}"/>
    <rect class="dot" x="16" y="16" width="6" height="6" rx="1" fill="${t.accent}"/>
    <text x="30" y="23" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.text}" letter-spacing="0.9">CONTRIBUTION ACTIVITY</text>
    ${snakeNode}
  </g>
  <rect x="0.5" y="0.5" width="719" height="211" rx="10" fill="none" stroke="${t.borderStrong}"/>
</svg>`;
}

async function fetchDataUri(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "zfrnaa-profile-generator" },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "image/svg+xml";
    const mime = contentType.split(";")[0].trim();
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

async function fetchStackIcons() {
  const [langMain, langchain, cloud, designMain, photoshop, workflow] =
    await Promise.all([
      fetchDataUri("https://skillicons.dev/icons?i=ts,react,python,flutter"),
      fetchDataUri("https://skills.syvixor.com/api/icons?i=langchain&perline=12&radius=40"),
      fetchDataUri("https://skillicons.dev/icons?i=azure,gcp,docker,githubactions,postgres,mysql"),
      fetchDataUri("https://skillicons.dev/icons?i=figma,blender,unreal"),
      fetchDataUri("https://skills.syvixor.com/api/icons?i=adobephotoshop&perline=12&radius=40"),
      fetchDataUri("https://skills.syvixor.com/api/icons?i=neovim,ollama,microsoftpowerautomate,gsap,davinciresolve,archlinux,googleantigravity,notion&perline=12&radius=40"),
    ]);
  return { langMain, langchain, cloud, designMain, photoshop, workflow };
}

function renderTechStack(t, icons) {
  // 2x2 grid of 354x94 rounded cards inside 720x200
  const cards = [
    {
      x: 0.5,
      y: 0.5,
      title: "LANGUAGES, FRONTEND & AI",
      imgs: [
        icons.langMain ? { href: icons.langMain, x: 76, y: 42, w: 160, h: 36 } : null,
        icons.langchain ? { href: icons.langchain, x: 242, y: 42, w: 36, h: 36 } : null,
      ].filter(Boolean),
    },
    {
      x: 365.5,
      y: 0.5,
      title: "CLOUD, DATABASES & DEVOPS",
      imgs: [
        icons.cloud ? { href: icons.cloud, x: 422, y: 42, w: 240, h: 36 } : null,
      ].filter(Boolean),
    },
    {
      x: 0.5,
      y: 105.5,
      title: "DESIGN, 3D & PROTOTYPING",
      imgs: [
        icons.designMain ? { href: icons.designMain, x: 96, y: 147, w: 120, h: 36 } : null,
        icons.photoshop ? { href: icons.photoshop, x: 222, y: 147, w: 36, h: 36 } : null,
      ].filter(Boolean),
    },
    {
      x: 365.5,
      y: 105.5,
      title: "WORKFLOW & ENVIRONMENT",
      imgs: [
        icons.workflow ? { href: icons.workflow, x: 392, y: 147, w: 300, h: 36 } : null,
      ].filter(Boolean),
    },
  ];

  const body = cards
    .map((c) => {
      const cx = c.x + 177;
      const imgs = c.imgs
        .map(
          (im) =>
            `<image href="${im.href}" x="${im.x}" y="${im.y}" width="${im.w}" height="${im.h}" preserveAspectRatio="xMidYMid meet"/>`
        )
        .join("");
      return `<rect x="${c.x}" y="${c.y}" width="354" height="94" rx="7" fill="${t.surface}" stroke="${t.border}"/>
      <text x="${cx}" y="${c.y + 26}" text-anchor="middle" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${t.subtle}" letter-spacing="0.8">${esc(c.title)}</text>
      ${imgs}`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="200" viewBox="0 0 720 200" role="img" aria-label="Tech Stack">
  ${body}
</svg>`;
}

function renderLinkTile(t, label, shortcut) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="48" viewBox="0 0 240 48" role="img" aria-label="${esc(label)}">
  <rect x="0.5" y="0.5" width="239" height="47" rx="7" fill="${t.bar}" stroke="${t.borderStrong}"/>
  <text x="18" y="29" font-family="${FONT_MONO}" font-size="13.5" font-weight="700" fill="${t.text}">${esc(label)} <tspan fill="${t.accent}">↗</tspan></text>
  ${renderKeycap(t, 184, 12, 38, shortcut)}
</svg>`;
}

async function main() {
  const [stats, stackIcons] = await Promise.all([
    fetchStats(),
    fetchStackIcons(),
  ]);
  const workItems = [
    {
      id: "deskpilot",
      title: "DeskPilot Agent",
      desc: "Autonomous desktop & workspace orchestrator for diagnostics, triage & LangGraph workflows.",
      stack: "Python · LangGraph",
      stars: stats.starsDeskPilot,
      keyLabel: "↵ Open",
      keyVariant: "active",
      dot: "accent",
      active: true,
    },
    {
      id: "5g",
      title: "Enterprise 5G Visualizer",
      desc: "Automated telecom mediation data pipelines & interactive geospatial node dashboards.",
      stack: "Java · PostgreSQL · Leaflet",
      stars: null,
      keyLabel: "ENTERPRISE",
      keyVariant: "muted",
      dot: "muted",
      active: false,
    },
    {
      id: "myuthm",
      title: "MyUTHM & TVET Ecosystem",
      desc: "Digitized academic QA workflows across 100+ courses & led mobile IA / UX overhaul.",
      stack: "React · Flutter · Figma",
      stars: null,
      keyLabel: "INTERNAL",
      keyVariant: "muted",
      dot: "muted",
      active: false,
    },
    {
      id: "kursus",
      title: "Kursus Git & GitHub (BM)",
      desc: "Interactive 9-chapter Bahasa Melayu Git guide for IT students + portfolio templates & PDF.",
      stack: "HTML · Open Education",
      stars: stats.starsKursus,
      keyLabel: "⌘4",
      keyVariant: "default",
      dot: "info",
      active: false,
    },
  ];

  const [snakeDark, snakeLight] = await Promise.all([
    loadSnakeInner("dark"),
    loadSnakeInner("light"),
  ]);

  for (const [mode, t] of Object.entries(THEMES)) {
    fs.writeFileSync(
      path.join(OUT_DIR, `hero-${mode}.svg`),
      renderHero(t, stats)
    );
    workItems.forEach((item, idx) => {
      fs.writeFileSync(
        path.join(OUT_DIR, `work-${item.id}-${mode}.svg`),
        renderWorkRow(t, item, idx === workItems.length - 1)
      );
    });
    OSS_ITEMS.forEach((r, idx) => {
      fs.writeFileSync(
        path.join(OUT_DIR, `oss-${r.id}-${mode}.svg`),
        renderOssRow(t, r, idx === OSS_ITEMS.length - 1)
      );
    });
    for (const [id, title, sub] of [
      ["work", "PINNED WORK", "4 items"],
      ["oss", "OPEN-SOURCE CONTRIBUTIONS", "merged community PRs"],
    ]) {
      fs.writeFileSync(
        path.join(OUT_DIR, `h-${id}-${mode}.svg`),
        renderSectionHeader(t, title, sub)
      );
    }
    fs.writeFileSync(
      path.join(OUT_DIR, `system-${mode}.svg`),
      renderSystemPanel(t, stackIcons, stats.topLangs)
    );
    fs.writeFileSync(
      path.join(OUT_DIR, `activity-${mode}.svg`),
      renderActivityPanel(t, mode === "dark" ? snakeDark : snakeLight)
    );
    for (const [id, label, kbd] of [
      ["threads", "Threads", "⌘T"],
      ["email", "Email", "⌘E"],
      ["portfolio", "Portfolio", "⌘P"],
    ]) {
      fs.writeFileSync(
        path.join(OUT_DIR, `link-${id}-${mode}.svg`),
        renderLinkTile(t, label, kbd)
      );
    }
  }

  console.log(`Generated dual-theme Command Palette SVGs in ${OUT_DIR} for @${USERNAME}`);
}

main();
