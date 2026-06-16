import { initState, update, buildUpgradePool } from './game.js';
import { render } from './renderer.js';
import { touch, detectMobile, initMobile, applyTouchToKeys,
         onTouchStart, onTouchMove, onTouchEnd, drawMobileHUD, mobileLayout } from './touch.js';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
let W = canvas.width  = window.innerWidth;
let H = canvas.height = window.innerHeight;

function onResize() {
  W = canvas.width  = window.innerWidth;
  H = canvas.height = window.innerHeight;
  if (touch.isMobile) initMobile(W, H);
}
window.addEventListener('resize', onResize);

// ── 鍵盤輸入 ─────────────────────────────────────────────
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.key] = true;
  if ([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
});
window.addEventListener('keyup', e => {
  if ((e.key==='q'||e.key==='Q') && state && gameRunning) state._qReleased = true;
  keys[e.key] = false;
});

// ── 滑鼠輸入 ─────────────────────────────────────────────
let mouseAngle = 0;
canvas.addEventListener('mousemove', e => {
  if (touch.isMobile) return;
  const sx = e.clientX-W/2, sy = e.clientY-H/2;
  const IX=0.866, IY=0.5;
  mouseAngle = Math.atan2((sy/IY-sx/IX)/2, (sx/IX+sy/IY)/2);
});

// ── 觸控輸入 ─────────────────────────────────────────────
canvas.addEventListener('touchstart',  e => onTouchStart(e, state),  { passive: false });
canvas.addEventListener('touchmove',   e => onTouchMove(e),          { passive: false });
canvas.addEventListener('touchend',    e => onTouchEnd(e, state),    { passive: false });
canvas.addEventListener('touchcancel', e => onTouchEnd(e, state),    { passive: false });

let state = null, gameRunning = false, lastT = null, rafId = null;
const pickedUpgrades = new Set();

function formatTime(s){ return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'); }
function fmtCd(v){ return v<=0?'就緒':v.toFixed(1)+'s'; }

function updateHUD() {
  const { player, kills, wave, gameTime, boss } = state;
  document.getElementById('hp-bar').style.width = Math.max(0,player.hp/player.maxHp*100)+'%';
  document.getElementById('exp-bar').style.width = (player.exp/player.expNeeded*100)+'%';
  document.getElementById('level-badge').textContent = `LV ${player.level} — ${Math.floor(player.exp)} / ${player.expNeeded} EXP`;
  document.getElementById('kills').textContent = kills;
  document.getElementById('kc').textContent = kills;
  document.getElementById('wave').textContent = wave;
  document.getElementById('tc').textContent = formatTime(gameTime);
  document.getElementById('cd-bar').style.width = Math.max(0,1-player.atkTimer/player.atkCd)*100+'%';

  const qReady = player.whirlCd<=0&&!player.whirlActive;
  const qEl = document.getElementById('skill-whirl');
  qEl.style.borderColor = player.whirlActive?'#ffffff':qReady?'#aa88ff':'#440066';
  qEl.style.color = player.whirlActive?'#ffffff':qReady?'#dd88ff':'#664466';
  document.getElementById('whirl-cd').textContent = player.whirlActive?'旋轉中！':fmtCd(player.whirlCd);
  document.getElementById('whirl-cd').style.color = player.whirlActive?'#ffffff':qReady?'#44ff88':'#888';

  const ra = player.rageTimer>0, rr = player.rageCd<=0;
  const rEl = document.getElementById('skill-rage');
  rEl.style.borderColor = ra?'#ff8800':rr?'#ff6600':'#663300';
  rEl.style.color = ra?'#ffcc00':rr?'#ff8844':'#664433';
  document.getElementById('rage-cd').textContent = ra?player.rageTimer.toFixed(1)+'s':fmtCd(player.rageCd);
  document.getElementById('rage-cd').style.color = ra?'#ffcc00':rr?'#44ff88':'#888';

  const dr = player.dashCd<=0;
  const dEl = document.getElementById('skill-dash');
  dEl.style.borderColor = dr?'#88aaff':'#224488';
  dEl.style.color = dr?'#aaccff':'#446688';
  document.getElementById('dash-cd').textContent = fmtCd(player.dashCd);
  document.getElementById('dash-cd').style.color = dr?'#44ff88':'#888';

  // BOSS 血條
  const bossBar = document.getElementById('boss-bar-section');
  if (boss) {
    bossBar.style.display = 'block';
    const f = boss.hp/boss.maxHp;
    document.getElementById('boss-hp-bar').style.width = Math.max(0,f*100)+'%';
    document.getElementById('boss-hp-bar').style.background =
      f>0.5?'linear-gradient(90deg,#880000,#cc0000)':
      f>0.25?'linear-gradient(90deg,#cc4400,#ff6600)':
      'linear-gradient(90deg,#cc8800,#ffffff)';
    document.getElementById('boss-hp-text').textContent =
      `Lv.${boss.wave}  ${Math.floor(boss.hp).toLocaleString()} / ${boss.maxHp.toLocaleString()}`;
  } else {
    bossBar.style.display = 'none';
  }

  // 手機模式隱藏桌面技能欄
  document.getElementById('skills').style.display = touch.isMobile ? 'none' : 'flex';
}

function showUpgrades() {
  gameRunning = false;
  if (rafId) cancelAnimationFrame(rafId);
  const panel = document.getElementById('upgrade-panel');
  panel.style.display = 'block';
  const opts = document.getElementById('upgrade-options');
  opts.innerHTML = '';

  const pool = buildUpgradePool(state.player, pickedUpgrades);
  const chosen = [], seen = new Set();
  let tries = 0;
  while (chosen.length<3 && tries<300) {
    tries++;
    const u = pool[Math.floor(Math.random()*pool.length)];
    if (!seen.has(u.name)) { seen.add(u.name); chosen.push(u); }
  }

  const tagLabel = { atk:'普攻流', skill:'技能流', general:'通用' };
  const tagColor  = { atk:'#ffaa44', skill:'#aa88ff', general:'#88cccc' };

  chosen.forEach(u => {
    const div = document.createElement('div');
    div.className = 'upgrade-card';
    const descText = typeof u.desc==='function' ? u.desc(state.player) : u.desc;
    div.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <h3>${u.name}</h3>
        <span style="font-size:14px;color:${tagColor[u.tag]};border:1px solid ${tagColor[u.tag]};padding:2px 8px;border-radius:4px">${tagLabel[u.tag]}</span>
      </div>
      <p>${descText}</p>`;
    div.addEventListener('click', () => {
      u.apply(state.player);
      pickedUpgrades.add(u.name);
      if (u.tag==='atk')   state.player._atkPicks++;
      if (u.tag==='skill') state.player._skillPicks++;
      panel.style.display = 'none';
      gameRunning = true; lastT = null;
      rafId = requestAnimationFrame(loop);
    });
    opts.appendChild(div);
  });
}

function onDeath() {
  gameRunning = false;
  const ov = document.getElementById('overlay');
  ov.innerHTML = `
    <h1 style="color:#660000;font-size:${touch.isMobile?'48':'84'}px;letter-spacing:8px;text-shadow:0 0 20px #cc0000">FALLEN</h1>
    <p style="color:#888;margin-bottom:16px;font-size:${touch.isMobile?'18':'28'}px">KILLS: ${state.kills} ｜ LV ${state.player.level} ｜ ${formatTime(state.gameTime)}</p>
    <button id="restart-btn" style="background:#1a0000;border:2px solid #cc0000;color:#ff4444;padding:${touch.isMobile?'16px 40px':'22px 72px'};font-size:${touch.isMobile?'24':'34'}px;cursor:pointer;font-family:'Courier New';letter-spacing:4px">↺ 再次挑戰</button>`;
  ov.style.display = 'flex';
  document.getElementById('restart-btn').addEventListener('click', startGame);
}

function loop(t) {
  if (!gameRunning) return;
  const dt = lastT ? Math.min((t-lastT)/1000, 0.05) : 0.016;
  lastT = t;

  // 手機端：合併觸控輸入進 keys
  if (touch.isMobile) {
    applyTouchToKeys(keys);
    // 朝向搖桿更新 mouseAngle
    if (touch.aimActive) mouseAngle = touch.aimAngle;
    // Q 長按中：持續標記預覽
    if (state) {
      state.player.whirlCharging = touch.qHeld;
      state.player.whirlAimAngle = mouseAngle;
      if (touch.qJustReleased) {
        state._qReleased = true;
        touch.qJustReleased = false;
      }
    }
  }

  update(state, dt, keys, mouseAngle, showUpgrades, onDeath);
  if (!gameRunning) return;

  render(ctx, state, W, H, state.gameTime, mouseAngle);

  // 手機 HUD 疊加在 canvas 上
  if (touch.isMobile) {
    drawMobileHUD(ctx, state.player, W, H);
  }

  updateHUD();
  rafId = requestAnimationFrame(loop);
}

function startGame() {
  document.getElementById('overlay').style.display = 'none';
  state = initState();
  pickedUpgrades.clear();
  gameRunning = true; lastT = null;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(loop);
}

// ── 啟動偵測 ─────────────────────────────────────────────
detectMobile();
if (touch.isMobile) {
  initMobile(W, H);
  // 手機版 overlay 縮小
  document.querySelector('#overlay h1').style.fontSize = '52px';
  document.querySelector('#overlay .subtitle').style.fontSize = '20px';
  document.querySelector('#overlay .keys').style.fontSize = '15px';
  document.querySelector('#overlay button').style.fontSize = '22px';
  document.querySelector('#overlay button').style.padding = '16px 40px';
  // 手機版升級卡片字縮小
  document.head.insertAdjacentHTML('beforeend',`
    <style>
      @media (max-width:768px) {
        #upgrade-panel{width:92vw;padding:20px;}
        #upgrade-panel h2{font-size:22px;}
        .upgrade-card{padding:14px 16px;}
        .upgrade-card h3{font-size:18px;}
        .upgrade-card p{font-size:14px;}
        #hud{padding:10px 12px;}
        #hp-bar-wrap,#exp-bar-wrap,#cd-bar-wrap{width:160px;}
        #level-badge{font-size:13px;}
        #cd-label{font-size:14px;}
        #stats{font-size:14px;}
        #boss-bar-section{width:80vw;}
      }
    </style>`);
}

document.getElementById('start-btn')?.addEventListener('click', startGame);
