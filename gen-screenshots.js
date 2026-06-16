// README 用のスクリーンショット(モックアップ)を生成する。
// 実コード(src/theme/colors.ts / 各 screen / ProgressRing / defaultPresets)の配色・
// レイアウト・文言をピクセル再現した HTML を一時生成し、ヘッドレス Chrome で PNG 化する。
// 出力: assets/screenshots/{timer-work,timer-break,presets,hero}.png(2x 解像度)
//
// 使い方: node gen-screenshots.js
//   - 一時 HTML は OS の temp に書き、描画後に削除する(リポジトリは汚さない)。
//   - Chrome は環境変数 CHROME_PATH か Windows の既定パスを探す。
//   - gen-qr.js / gen-sounds.js と同様、必要時に再生成するための常駐スクリプト。
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

// ── design token(src/theme/colors.ts と同値) ──
const c = {
  background: '#1f1d2b',
  surface: '#2a2838',
  textPrimary: '#ffffff',
  textSubtle: '#c8c5e0',
  textMuted: '#a39fc9',
  work: '#ec5f59',
  break: '#5cc6b0',
  border: '#4a4763',
};

// ── 端末フレームの寸法 ──
const SCREEN_W = 360;
const SCREEN_H = 740;
const BEZEL = 12;
const MARGIN = 18; // shadow 用の外側余白
const DEV_W = SCREEN_W + BEZEL * 2;
const DEV_H = SCREEN_H + BEZEL * 2;
const PAGE_W = DEV_W + MARGIN * 2;
const PAGE_H = DEV_H + MARGIN * 2;

const FONT =
  "-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans JP','Hiragino Kaku Gothic ProN','Yu Gothic',Meiryo,sans-serif";

// 進捗リング(ProgressRing.tsx と同じ dash/transform 計算で時計回りに減る)
function ring(size, stroke, color, progress) {
  const r = (size - stroke) / 2;
  const cc = size / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.min(Math.max(progress, 0), 1);
  const off = circ * (1 - clamped);
  const arc =
    clamped > 0
      ? `<circle cx="${cc}" cy="${cc}" r="${r}" stroke="${color}" stroke-width="${stroke}" fill="none"
           stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}"
           transform="translate(${size} 0) scale(-1 1) rotate(-90 ${cc} ${cc})" />`
      : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${cc}" cy="${cc}" r="${r}" stroke="${c.border}" stroke-width="${stroke}" fill="none" />
    ${arc}
  </svg>`;
}

// iOS 風ステータスバー(白アイコン)
function statusBar() {
  return `<div class="statusbar">
    <span class="sb-time">9:41</span>
    <span class="sb-right"><span class="sb-sig"></span><span class="sb-wifi"></span><span class="sb-batt"></span></span>
  </div>`;
}

// native-stack 風ヘッダー(背景=背景色, 下境界=surface, タイトル白, アクセント=work)
function header({ title, left, right }) {
  return `<div class="header">
    ${left ? `<span class="hdr-left">${left}</span>` : ''}
    <span class="hdr-title">${title}</span>
    ${right ? `<span class="hdr-right">${right}</span>` : ''}
  </div>`;
}

// タイマー画面(TimerScreen.tsx 準拠)
function timerScreen({ presetName, taskName, phase, time, progress, round, status }) {
  const isWork = phase === 'WORK';
  const accent = isWork ? c.work : c.break;
  const stepLabel = isWork ? '作業' : '休憩';
  return `
  ${statusBar()}
  ${header({ title: presetName, right: `<span class="accent">プリセット</span>` })}
  <div class="timer">
    <div class="taskname">${taskName}</div>
    <div class="ringwrap" style="width:236px;height:236px;">
      ${ring(236, 13, accent, progress)}
      <div class="ringcenter">
        <div class="steptype" style="color:${accent};">${stepLabel}</div>
        <div class="time">${time}</div>
      </div>
    </div>
    <div class="round">${round}</div>
    <div class="status">${status}</div>
    <div class="btnrow">
      <div class="btn btn-primary">一時停止</div>
      <div class="btn btn-secondary">リセット</div>
    </div>
  </div>`;
}

// プリセット一覧(PresetsScreen.tsx 準拠)
function presetsScreen(rows) {
  const list = rows
    .map(
      (r) => `
    <div class="prow ${r.selected ? 'sel' : ''}">
      <div class="radio ${r.selected ? 'radio-sel' : ''}">${r.selected ? '<span class="dot"></span>' : ''}</div>
      <div class="prowtext">
        <div class="pname">${r.name}</div>
        <div class="psummary">${r.steps} ステップ / ${r.repeat} 周</div>
      </div>
      <div class="editbtn accent">編集</div>
    </div>`,
    )
    .join('');
  return `
  ${statusBar()}
  ${header({ title: 'プリセット', left: '<span class="accent chevron">‹</span>', right: `<span class="accent">新規</span>` })}
  <div class="plist">${list}</div>`;
}

const css = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${PAGE_W}px; height: ${PAGE_H}px; }
  body { display: flex; align-items: center; justify-content: center;
    font-family: ${FONT}; -webkit-font-smoothing: antialiased; background: transparent; }
  .device { width: ${DEV_W}px; height: ${DEV_H}px; padding: ${BEZEL}px;
    background: #0b0b10; border-radius: 46px;
    box-shadow: 0 28px 60px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.04); }
  .screen { width: ${SCREEN_W}px; height: ${SCREEN_H}px; border-radius: 36px; overflow: hidden;
    background: ${c.background}; color: ${c.textPrimary}; display: flex; flex-direction: column;
    position: relative; }
  .accent { color: ${c.work}; }
  .statusbar { height: 44px; display: flex; align-items: center; justify-content: space-between;
    padding: 0 26px; font-size: 15px; font-weight: 600; color: ${c.textPrimary}; }
  .sb-right { display: flex; align-items: center; gap: 6px; }
  .sb-sig { width: 17px; height: 11px; background: ${c.textPrimary};
    clip-path: polygon(0 70%,18% 70%,18% 100%,0 100%, 27% 45%,45% 45%,45% 100%,27% 100%, 55% 22%,73% 22%,73% 100%,55% 100%, 82% 0,100% 0,100% 100%,82% 100%); }
  .sb-wifi { width: 16px; height: 12px; background: ${c.textPrimary};
    clip-path: path('M8 12 L2 6 A8 8 0 0 1 14 6 Z'); }
  .sb-batt { width: 24px; height: 12px; border: 1.5px solid rgba(255,255,255,.8); border-radius: 3px;
    position: relative; }
  .sb-batt::before { content:''; position:absolute; top:2px; left:1.5px; bottom:2px; width:16px;
    background: ${c.textPrimary}; border-radius:1px; }
  .sb-batt::after { content:''; position:absolute; right:-3px; top:3.5px; width:2px; height:5px;
    background: rgba(255,255,255,.8); border-radius:0 1px 1px 0; }
  .header { height: 52px; display: flex; align-items: center; justify-content: center;
    position: relative; border-bottom: 1px solid ${c.surface}; }
  .hdr-title { font-size: 17px; font-weight: 600; color: ${c.textPrimary}; }
  .hdr-right { position: absolute; right: 16px; font-size: 16px; }
  .hdr-left { position: absolute; left: 14px; font-size: 16px; }
  .chevron { font-size: 30px; line-height: 1; font-weight: 400; }
  .timer { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 0 24px; }
  .taskname { font-size: 21px; font-weight: 600; color: ${c.textPrimary}; margin-bottom: 28px;
    text-align: center; }
  .ringwrap { position: relative; }
  .ringcenter { position: absolute; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center; }
  .steptype { font-size: 19px; font-weight: 700; letter-spacing: 2px; margin-bottom: 4px; }
  .time { font-size: 56px; font-weight: 200; color: ${c.textPrimary};
    font-variant-numeric: tabular-nums; line-height: 1; }
  .round { color: ${c.textMuted}; font-size: 15px; margin-top: 26px; }
  .status { color: ${c.textMuted}; font-size: 17px; margin-top: 8px; margin-bottom: 44px; }
  .btnrow { display: flex; gap: 14px; }
  .btn { padding: 15px 18px; border-radius: 30px; min-width: 124px; text-align: center;
    font-size: 17px; font-weight: 600; }
  .btn-primary { background: ${c.work}; color: ${c.textPrimary}; }
  .btn-secondary { background: transparent; border: 1px solid ${c.border}; color: ${c.textSubtle}; }
  .plist { flex: 1; padding-top: 8px; }
  .prow { display: flex; align-items: center; min-height: 62px; padding: 12px 8px 12px 20px; }
  .prow.sel { background: rgba(255,255,255,.015); }
  .radio { width: 22px; height: 22px; border-radius: 11px; border: 2px solid ${c.border};
    display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
  .radio-sel { border-color: ${c.work}; }
  .dot { width: 10px; height: 10px; border-radius: 5px; background: ${c.work}; }
  .prowtext { flex: 1; margin-left: 16px; }
  .pname { color: ${c.textPrimary}; font-size: 17px; font-weight: 600; }
  .psummary { color: ${c.textMuted}; font-size: 14px; margin-top: 2px; }
  .editbtn { font-size: 15px; font-weight: 600; padding: 8px 12px; }
`;

// ── hero(3 台を並べた横長バナー) ──
const GAP = 40;
const PAD = 48;
const HERO_W = DEV_W * 3 + GAP * 2 + PAD * 2;
const HERO_H = DEV_H + PAD * 2;
const heroCss = `
  body.hero { background: radial-gradient(120% 120% at 50% 0%, #2a2740 0%, ${c.background} 55%, #15131d 100%); }
  .herorow { display: flex; gap: ${GAP}px; align-items: center; justify-content: center; }
  .herorow .device:nth-child(1) { transform: translateY(18px) scale(.96); }
  .herorow .device:nth-child(3) { transform: translateY(18px) scale(.96); }
`;

function device(inner) {
  return `<div class="device"><div class="screen">${inner}</div></div>`;
}
function doc(body, { hero = false, w = PAGE_W, h = PAGE_H } = {}) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}${hero ? heroCss : ''}</style></head>
    <body class="${hero ? 'hero' : ''}" style="width:${w}px;height:${h}px;">${body}</body></html>`;
}

const PRESETS = [
  { name: 'ポモドーロ', steps: 2, repeat: 4, selected: true },
  { name: 'ショート', steps: 2, repeat: 3 },
  { name: 'ディープ', steps: 2, repeat: 6 },
  { name: 'テスト用', steps: 2, repeat: 2 },
];
const WORK = {
  presetName: 'ポモドーロ', taskName: '集中タスク', phase: 'WORK',
  time: '18:32', progress: 18.53 / 25, round: '1 / 4 周目', status: '集中中…',
};
const BREAK = {
  presetName: 'ポモドーロ', taskName: '集中タスク', phase: 'BREAK',
  time: '03:47', progress: 3.78 / 5, round: '1 / 4 周目', status: '休憩中…',
};

const pages = [
  { name: 'timer-work', html: doc(device(timerScreen(WORK))), w: PAGE_W, h: PAGE_H },
  { name: 'timer-break', html: doc(device(timerScreen(BREAK))), w: PAGE_W, h: PAGE_H },
  { name: 'presets', html: doc(device(presetsScreen(PRESETS))), w: PAGE_W, h: PAGE_H },
  {
    name: 'hero',
    html: doc(
      `<div class="herorow">${device(presetsScreen(PRESETS))}${device(timerScreen(WORK))}${device(timerScreen(BREAK))}</div>`,
      { hero: true, w: HERO_W, h: HERO_H },
    ),
    w: HERO_W,
    h: HERO_H,
  },
];

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  throw new Error('Chrome/Edge が見つかりません。CHROME_PATH を設定してください。');
}

function main() {
  const chrome = findChrome();
  const outDir = path.join(__dirname, 'assets', 'screenshots');
  fs.mkdirSync(outDir, { recursive: true });
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pomo-shots-'));
  const profile = path.join(tmpRoot, 'profile');
  try {
    for (const pg of pages) {
      const htmlPath = path.join(tmpRoot, `${pg.name}.html`);
      fs.writeFileSync(htmlPath, pg.html);
      const out = path.join(outDir, `${pg.name}.png`);
      execFileSync(chrome, [
        '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${profile}`, '--hide-scrollbars', '--force-device-scale-factor=2',
        '--default-background-color=00000000', `--window-size=${pg.w},${pg.h}`,
        `--screenshot=${out}`, `file:///${htmlPath.replace(/\\/g, '/')}`,
      ], { stdio: 'ignore' });
      console.log('generated', path.relative(__dirname, out));
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main();
