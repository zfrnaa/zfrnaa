import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_REPOSITORY_OWNER || "zfrnaa";
const TOKEN = process.env.GITHUB_TOKEN || "";
const OUT_DIR = path.resolve(process.cwd(), "dist");

fs.mkdirSync(OUT_DIR, { recursive: true });

const THEMES = {
  dark: {
    bg: "#0d1117",
    surface: "#0b0f15",
    surface2: "#11161f",
    border: "#21262d",
    text: "#f0f6fc",
    muted: "#b1bac4",
    subtle: "#8b949e",
    accent: "#f59e0b",
    accentInk: "#0d1117",
    info: "#7dd3fc",
    merged: "#3fb950",
    waveHi: "#f59e0b",
    waveMid: "#b45309",
    waveLow: "#21262d",
    waveOff: "#11161f",
  },
  light: {
    bg: "#ffffff",
    surface: "#f6f8fa",
    surface2: "#eef1f5",
    border: "#d0d7de",
    text: "#1f2328",
    muted: "#424a53",
    subtle: "#59636e",
    accent: "#d97706",
    accentInk: "#ffffff",
    info: "#0284c7",
    merged: "#1a7f37",
    waveHi: "#d97706",
    waveMid: "#f59e0b",
    waveLow: "#d0d7de",
    waveOff: "#eaeef2",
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
    publicRepos: 37,
    mergedPrs: 27,
    issuesCreated: 12,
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
  const cellH = 6;
  const ox = 18;
  const oy = 31;

  // 4x4 Bayer matrix normalized 0..15 for crisp architectural dithering
  const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  // Return cell type: 0 = sky, 1 = building body, 2 = lit/accent spire or window
  function sampleSkyline(x, y) {
    // y = 0 is top, y = 14 is ground
    const fromBottom = rows - 1 - y;

    // 1. Merdeka 118 (cols 24..34)
    if (x === 29 && fromBottom <= 14) return fromBottom >= 12 ? 2 : 1;
    if (x >= 27 && x <= 31 && fromBottom <= 10) return (x === 29 && fromBottom % 2 === 0) ? 2 : 1;
    if (x >= 25 && x <= 33 && fromBottom <= 7) return 1;
    if (x >= 24 && x <= 34 && fromBottom <= 4) return 1;

    // 2. KL Tower / Menara KL (cols 51..57)
    if (x === 54 && fromBottom <= 13) return fromBottom >= 11 ? 2 : 1;
    if (x >= 52 && x <= 56 && fromBottom >= 7 && fromBottom <= 9) return fromBottom === 8 ? 2 : 1;
    if (x >= 53 && x <= 55 && fromBottom <= 6) return 1;

    // 3. Petronas Twin Towers + Skybridge (cols 75..97)
    // Left tower center = 80, Right tower center = 92
    for (const cx of [80, 92]) {
      const dx = Math.abs(x - cx);
      if (dx === 0 && fromBottom <= 14) return fromBottom >= 12 ? 2 : 1;
      if (dx <= 1 && fromBottom <= 11) return (fromBottom === 11) ? 2 : 1;
      if (dx <= 2 && fromBottom <= 9) return (dx === 0 && fromBottom % 3 === 0) ? 2 : 1;
      if (dx <= 3 && fromBottom <= 6) return 1;
    }
    // Iconic Skybridge connecting the two towers
    if (x >= 83 && x <= 89 && (fromBottom === 5 || fromBottom === 6)) {
      return fromBottom === 6 ? 2 : 1;
    }

    // 4. Exchange 106 / TRX (cols 114..122)
    if (x >= 116 && x <= 120 && fromBottom <= 11) return fromBottom >= 9 ? 2 : 1;
    if (x >= 115 && x <= 121 && fromBottom <= 8) return 1;

    // 5. Mid-rise KL urban skyline blocks
    const blocks = [
      [3, 9, 4], [11, 16, 6], [18, 22, 3], [37, 42, 5], [44, 48, 3],
      [60, 65, 5], [67, 72, 4], [100, 105, 5], [107, 111, 4],
      [125, 130, 5], [133, 139, 4], [141, 143, 2],
    ];
    for (const [x1, x2, h] of blocks) {
      if (x >= x1 && x <= x2 && fromBottom <= h) {
        return (fromBottom === h && (x + h) % 4 === 0) ? 2 : 1;
      }
    }

    // Ground line
    if (fromBottom === 0) return 1;
    return 0;
  }

  const rects = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const kind = sampleSkyline(x, y);
      const b = bayer[y % 4][x % 4];
      let fill = null;

      if (kind === 2) {
        fill = t.waveHi;
        const cls = (x + y) % 3 === 0 ? "tw1" : (x + y) % 3 === 1 ? "tw2" : "tw3";
        rects.push(
          `<rect class="${cls}" x="${ox + x * cellW}" y="${oy + y * cellH}" width="4.5" height="4.5" fill="${fill}"/>`
        );
        continue;
      } else if (kind === 1) {
        // Subtle dithered texture inside building silhouettes
        fill = (y > 4 && b < 4) ? t.waveMid : t.text;
        const opacity = fill === t.text ? (y < 6 ? "0.75" : "0.45") : "0.85";
        rects.push(
          `<rect x="${ox + x * cellW}" y="${oy + y * cellH}" width="4.5" height="4.5" fill="${fill}" opacity="${opacity}"/>`
        );
        continue;
      } else {
        // Atmospheric Bayer-dithered horizon glow behind skyline
        const glow = Math.max(0, (y - 5) / 10);
        if (glow * 14 > b) {
          fill = t.waveLow;
        }
      }

      if (fill) {
        rects.push(
          `<rect x="${ox + x * cellW}" y="${oy + y * cellH}" width="4.5" height="4.5" fill="${fill}"/>`
        );
      }
    }
  }
  return rects.join("");
}

function renderHero(t, stats) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="340" viewBox="0 0 760 340" role="img" aria-label="Rann (@zfrnaa) — AI Product Engineer and UI/UX Designer">
  <style>
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
    @keyframes twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.22; } }
    @keyframes beamLeft {
      0%, 100% { transform: rotate(-28deg); }
      50% { transform: rotate(24deg); }
    }
    @keyframes beamRight {
      0%, 100% { transform: rotate(26deg); }
      50% { transform: rotate(-24deg); }
    }
    @keyframes riseIn {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .beacon { animation: pulse 2s ease-in-out infinite; }
    .tw1 { animation: twinkle 3.6s ease-in-out infinite; }
    .tw2 { animation: twinkle 4.8s ease-in-out 1.1s infinite; }
    .tw3 { animation: twinkle 5.8s ease-in-out 2.2s infinite; }
    .beam-l { transform-origin: 210px 124px; animation: beamLeft 6.4s ease-in-out infinite; }
    .beam-r { transform-origin: 550px 124px; animation: beamRight 7.6s ease-in-out infinite; }
    .enter-1 { animation: riseIn 480ms cubic-bezier(0.23, 1, 0.32, 1) both; }
    .enter-2 { animation: riseIn 480ms cubic-bezier(0.23, 1, 0.32, 1) 80ms both; }
    .enter-3 { animation: riseIn 480ms cubic-bezier(0.23, 1, 0.32, 1) 160ms both; }
    .enter-4 { animation: riseIn 480ms cubic-bezier(0.23, 1, 0.32, 1) 240ms both; }
  </style>
  <defs>
    <clipPath id="skyClip"><rect x="1" y="1" width="758" height="120"/></clipPath>
    <linearGradient id="beamAmber" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0.30"/>
      <stop offset="55%" stop-color="${t.accent}" stop-opacity="0.11"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="beamBlue" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="${t.info}" stop-opacity="0.30"/>
      <stop offset="55%" stop-color="${t.info}" stop-opacity="0.11"/>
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
  <rect x="0.5" y="0.5" width="759" height="339" fill="${t.surface}" stroke="${t.border}"/>
  <!-- Top Wave Canvas -->
  <rect x="1" y="1" width="758" height="120" fill="${t.bg}"/>
  <g clip-path="url(#skyClip)">
    <polygon class="beam-l" points="204,124 216,124 275,-25 145,-25" fill="url(#beamAmber)"/>
    <polygon class="beam-r" points="544,124 556,124 615,-25 485,-25" fill="url(#beamBlue)"/>
  </g>
  <line x1="1" y1="121" x2="759" y2="121" stroke="${t.border}"/>
  <text x="18" y="23" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}" letter-spacing="0.5">zfrnaa <tspan class="beacon" fill="${t.accent}" font-weight="700">■</tspan><tspan fill="${t.accent}" font-weight="700"> SHIPPING</tspan></text>
  <text x="742" y="23" text-anchor="end" font-family="${FONT_MONO}" font-size="11.5" fill="${t.subtle}" letter-spacing="0.3">Kuala Lumpur · MYT +08</text>
  <svg x="0" y="0" width="760" height="120" viewBox="0 0 900 120" preserveAspectRatio="xMidYMid slice">
    ${buildKLSkyline(t)}
  </svg>

  <!-- Left Identity Column -->
  <line x1="452" y1="121" x2="452" y2="339" stroke="${t.border}"/>
  <g class="enter-1">
    <text x="20" y="168" font-family="${FONT_SANS}" font-size="38" font-weight="700" fill="url(#nameSweep)" letter-spacing="-1.2">Rann</text>
    <text x="20" y="194" font-family="${FONT_SANS}" font-size="15.5" font-weight="600" fill="${t.accent}">AI Product Engineer <tspan fill="${t.subtle}">·</tspan> <tspan fill="${t.info}">UI/UX Designer</tspan></text>
  </g>
  <g class="enter-2">
    <text x="20" y="218" font-family="${FONT_SANS}" font-size="13.5" fill="${t.muted}">Designing autonomous agentic workflows, scalable</text>
    <text x="20" y="237" font-family="${FONT_SANS}" font-size="13.5" fill="${t.muted}">backends &amp; human-centered UI — Code and UI for love.</text>
  </g>

  <line x1="20" y1="258" x2="432" y2="258" stroke="${t.border}"/>
  <g class="enter-3">
    <text x="20" y="282" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${t.subtle}">MISSION</text>
    <text x="90" y="282" font-family="${FONT_MONO}" font-size="12" fill="${t.text}">Building cross-platform apps with .NET &amp; One</text>
    <text x="20" y="306" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${t.subtle}">STATUS</text>
    <text x="90" y="306" font-family="${FONT_MONO}" font-size="12" fill="${t.text}">Open to Engineering &amp; Design roles</text>
  </g>

  <!-- Right 2x2 Telemetry Grid -->
  <line x1="606" y1="121" x2="606" y2="339" stroke="${t.border}"/>
  <line x1="452" y1="230" x2="759" y2="230" stroke="${t.border}"/>

  <g class="enter-4">
    <!-- Cell 1 -->
    <text x="470" y="148" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${t.subtle}" letter-spacing="0.6">REPOSITORIES</text>
    <text x="470" y="186" font-family="${FONT_SANS}" font-size="24" font-weight="700" fill="${t.text}">${esc(stats.publicRepos)}</text>
    <text x="470" y="208" font-family="${FONT_MONO}" font-size="11.5" fill="${t.muted}">public repos</text>

    <!-- Cell 2 -->
    <text x="624" y="148" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${t.subtle}" letter-spacing="0.6">OSS IMPACT</text>
    <text x="624" y="186" font-family="${FONT_SANS}" font-size="24" font-weight="700" fill="${t.accent}">${esc(stats.mergedPrs)}+ PRs</text>
    <text x="624" y="208" font-family="${FONT_MONO}" font-size="11.5" fill="${t.muted}">${esc(stats.issuesCreated)} issues opened</text>

    <!-- Cell 3 -->
    <text x="470" y="256" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${t.subtle}" letter-spacing="0.6">FOCUS</text>
    <text x="470" y="294" font-family="${FONT_SANS}" font-size="21" font-weight="700" fill="${t.info}">Agents · UI</text>
    <text x="470" y="316" font-family="${FONT_MONO}" font-size="11.5" fill="${t.muted}">LangGraph · WinUI</text>

    <!-- Cell 4 -->
    <text x="624" y="256" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${t.subtle}" letter-spacing="0.6">LOCATION</text>
    <text x="624" y="294" font-family="${FONT_SANS}" font-size="21" font-weight="700" fill="${t.text}">MYT +08</text>
    <text x="624" y="316" font-family="${FONT_MONO}" font-size="11.5" fill="${t.muted}">Malaysia</text>
  </g>
</svg>`;
}

function renderWorkCard(t, item) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="206" viewBox="0 0 380 206" role="img" aria-label="${esc(item.title)}">
  <rect x="0.5" y="0.5" width="379" height="205" fill="${t.surface}" stroke="${t.border}"/>
  <!-- Top Bar -->
  <line x1="1" y1="36" x2="379" y2="36" stroke="${t.border}"/>
  <text x="14" y="23" font-family="${FONT_MONO}" font-size="12" fill="${t.muted}">${esc(item.slug)}</text>
  <text x="366" y="23" text-anchor="end" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${t.accent}">${esc(item.tag)}</text>

  <!-- Middle Body -->
  <rect x="1" y="37" width="378" height="122" fill="${t.surface2}"/>
  <text x="14" y="66" font-family="${FONT_SANS}" font-size="19" font-weight="700" fill="${t.text}" letter-spacing="-0.3">${esc(item.title)}</text>
  <text x="14" y="92" font-family="${FONT_SANS}" font-size="13.5" fill="${t.muted}">${esc(item.line1)}</text>
  <text x="14" y="112" font-family="${FONT_SANS}" font-size="13.5" fill="${t.muted}">${esc(item.line2)}</text>
  <text x="14" y="132" font-family="${FONT_SANS}" font-size="13.5" fill="${t.muted}">${esc(item.line3)}</text>

  <!-- Footer -->
  <line x1="1" y1="159" x2="379" y2="159" stroke="${t.border}"/>
  <text x="14" y="187" font-family="${FONT_MONO}" font-size="12" fill="${t.info}">${esc(item.stack)}</text>
  ${
    item.primary
      ? `<rect x="278" y="170" width="88" height="24" fill="${t.accent}"/>
  <text x="322" y="186" text-anchor="middle" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${t.accentInk}">${esc(item.cta)}</text>`
      : `<rect x="278" y="170" width="88" height="24" fill="none" stroke="${t.border}"/>
  <text x="322" y="186" text-anchor="middle" font-family="${FONT_MONO}" font-size="11" font-weight="600" fill="${t.subtle}">${esc(item.cta)}</text>`
  }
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
    pr: "PasarMalam.app — map UX, direction chooser & navigation for 1,000+ markets",
  },
  {
    id: "skills-icons",
    repo: "syvixor/skills-icons",
    pr: "docs: add Bahasa Melayu (Malay) translation for community documentation",
  },
];

function renderOssRow(t, r) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="52" viewBox="0 0 760 52" role="img" aria-label="${esc(r.repo)} — ${esc(r.pr)}">
  <rect x="0.5" y="0.5" width="759" height="51" fill="${t.surface}" stroke="${t.border}"/>
  <text x="18" y="31" font-family="${FONT_MONO}" font-size="13" font-weight="700" fill="${t.text}">${esc(r.repo)} <tspan fill="${t.accent}">↗</tspan></text>
  <text x="742" y="31" text-anchor="end" font-family="${FONT_SANS}" font-size="12.5" fill="${t.muted}">${esc(r.pr)}</text>
</svg>`;
}

function renderTopLangs(t, topLangs) {
  const palette = [t.accent, t.info, t.merged, t.muted, t.subtle];
  const barX = 18;
  const barW = 724;
  const gap = 2;
  const usableW = barW - gap * (topLangs.length - 1);
  let curX = barX;
  const segments = topLangs
    .map((lang, i) => {
      const w =
        i === topLangs.length - 1
          ? barX + barW - curX
          : Math.max(8, Math.round((lang.pct / 100) * usableW));
      const rect = `<rect x="${curX}" y="44" width="${w}" height="10" rx="1.5" fill="${palette[i % palette.length]}"/>`;
      curX += w + gap;
      return rect;
    })
    .join("");

  const colW = Math.floor(barW / topLangs.length);
  const legend = topLangs
    .map((lang, i) => {
      const x = barX + i * colW;
      const color = palette[i % palette.length];
      return `<rect x="${x}" y="74" width="8" height="8" rx="1.5" fill="${color}"/>
      <text x="${x + 14}" y="82" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.text}">${esc(lang.name)}</text>
      <text x="${x + 14}" y="98" font-family="${FONT_MONO}" font-size="11.5" fill="${t.muted}">${esc(lang.pct)}%</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="116" viewBox="0 0 760 116" role="img" aria-label="Top 5 Languages">
  <style>
    @keyframes barDraw { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes fadeUp { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
    .bar-wrap { transform-origin: 18px 49px; animation: barDraw 750ms cubic-bezier(0.23, 1, 0.32, 1) both; }
    .legend-wrap { animation: fadeUp 500ms cubic-bezier(0.23, 1, 0.32, 1) 200ms both; }
  </style>
  <rect x="0.5" y="0.5" width="759" height="115" fill="${t.surface}" stroke="${t.border}"/>
  <text x="18" y="27" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${t.subtle}" letter-spacing="0.6">TOP 5 LANGUAGES</text>
  <text x="742" y="27" text-anchor="end" font-family="${FONT_MONO}" font-size="11.5" fill="${t.muted}">recent repositories · by bytes</text>
  <g class="bar-wrap">${segments}</g>
  <g class="legend-wrap">${legend}</g>
</svg>`;
}

function renderSectionHeader(t, title, subtitle) {
  const titleWidth = title.length * 8.2 + 16;
  const subWidth = subtitle ? subtitle.length * 7.2 + 16 : 0;
  const lineEnd = subtitle ? 760 - subWidth : 760;
  const lineStart = Math.round(titleWidth + 8);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="28" viewBox="0 0 760 28" role="img" aria-label="${esc(title)}">
  <style>
    @keyframes ruleDraw { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes dotPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
    .rule { transform-origin: ${lineStart}px 13.5px; animation: ruleDraw 600ms cubic-bezier(0.23, 1, 0.32, 1) both; }
    .dot { animation: dotPulse 3.2s ease-in-out infinite; }
  </style>
  <rect class="dot" x="0" y="10" width="6" height="6" fill="${t.accent}"/>
  <text x="14" y="17" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.text}" letter-spacing="0.9">${esc(title)}</text>
  <line class="rule" x1="${lineStart}" y1="13.5" x2="${Math.round(lineEnd)}" y2="13.5" stroke="${t.border}"/>
  ${
    subtitle
      ? `<text x="760" y="17" text-anchor="end" font-family="${FONT_MONO}" font-size="11" fill="${t.subtle}">${esc(subtitle)}</text>`
      : ""
  }
</svg>`;
}

function renderLinkTile(t, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="46" viewBox="0 0 300 46" role="img" aria-label="${esc(label)}">
  <rect x="0.5" y="0.5" width="299" height="45" fill="${t.surface}" stroke="${t.border}"/>
  <text x="150" y="27" text-anchor="middle" font-family="${FONT_MONO}" font-size="12.5" font-weight="700" fill="${t.text}">${esc(label)} <tspan fill="${t.accent}">↗</tspan></text>
</svg>`;
}

async function main() {
  const stats = await fetchStats();
  const workItems = [
    {
      id: "deskpilot",
      slug: "deskpilot-agent",
      tag: `AI AGENT · ★ ${stats.starsDeskPilot}`,
      title: "DeskPilot Agent",
      line1: "Autonomous desktop & workspace orchestrator",
      line2: "for on-boot diagnostics, schedule triage, and",
      line3: "stateful multi-step LangGraph workflows.",
      stack: "Python · LangGraph · LangSmith",
      cta: "VIEW REPO",
      primary: true,
    },
    {
      id: "5g",
      slug: "enterprise-5g",
      tag: "PREVIOUS WORK",
      title: "Enterprise 5G Visualizer",
      line1: "Automated telecom mediation data pipelines",
      line2: "and interactive geospatial node visualization",
      line3: "dashboards for network engineering teams.",
      stack: "Java · PostgreSQL · Leaflet.js",
      cta: "ENTERPRISE",
      primary: false,
    },
    {
      id: "myuthm",
      slug: "myuthm-tvet",
      tag: "PREVIOUS WORK",
      title: "MyUTHM & TVET Ecosystem",
      line1: "Digitized academic QA workflows across 100+",
      line2: "courses and led usability research & mobile",
      line3: "information architecture overhaul.",
      stack: "React · Flutter · Firebase · Figma",
      cta: "INTERNAL",
      primary: false,
    },
    {
      id: "kursus",
      slug: "kursus-git-github",
      tag: `COMMUNITY · ★ ${stats.starsKursus}`,
      title: "Kursus Git & GitHub (BM)",
      line1: "Interactive 9-chapter Git & GitHub guide in",
      line2: "Bahasa Melayu for IT students, with HTML/CSS",
      line3: "portfolio templates and PDF cheatsheet.",
      stack: "HTML · CSS · Open Education",
      cta: "VIEW REPO",
      primary: true,
    },
  ];

  for (const [mode, t] of Object.entries(THEMES)) {
    fs.writeFileSync(
      path.join(OUT_DIR, `hero-${mode}.svg`),
      renderHero(t, stats)
    );
    for (const item of workItems) {
      fs.writeFileSync(
        path.join(OUT_DIR, `work-${item.id}-${mode}.svg`),
        renderWorkCard(t, item)
      );
    }
    for (const r of OSS_ITEMS) {
      fs.writeFileSync(
        path.join(OUT_DIR, `oss-${r.id}-${mode}.svg`),
        renderOssRow(t, r)
      );
    }
    for (const [id, title, sub] of [
      ["work", "SELECTED WORK", "personal builds & previous work"],
      ["oss", "OPEN-SOURCE CONTRIBUTIONS", "merged community PRs"],
      ["stack", "TECH STACK", "tools & languages"],
      ["activity", "CONTRIBUTION ACTIVITY", ""],
    ]) {
      fs.writeFileSync(
        path.join(OUT_DIR, `h-${id}-${mode}.svg`),
        renderSectionHeader(t, title, sub)
      );
    }
    fs.writeFileSync(
      path.join(OUT_DIR, `langs-${mode}.svg`),
      renderTopLangs(t, stats.topLangs)
    );
    for (const [id, label] of [
      ["threads", "threads"],
      ["email", "email"],
      ["portfolio", "portfolio"],
    ]) {
      fs.writeFileSync(
        path.join(OUT_DIR, `link-${id}-${mode}.svg`),
        renderLinkTile(t, label)
      );
    }
  }

  console.log(`Generated dual-theme SVGs in ${OUT_DIR} for @${USERNAME}`);
}

main();
