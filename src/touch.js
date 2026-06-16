// ── 手機觸控輸入層 ────────────────────────────────────────
// 輸出：與 main.js 相同介面的 keys、mouseAngle，以及 mobile 狀態

export const touch = {
  isMobile: false,

  // 移動搖桿
  moveX: 0,
  moveY: 0,

  // 朝向搖桿 → 對應 mouseAngle
  aimAngle: 0,
  aimActive: false,   // 朝向搖桿是否正在操作

  // 技能狀態
  qHeld: false,
  qJustReleased: false,
  ePressed: false,
  dashPressed: false,
};

// 搖桿內部狀態
const sticks = {
  move:  { id: null, startX: 0, startY: 0, cx: 0, cy: 0 },
  aim:   { id: null, startX: 0, startY: 0, cx: 0, cy: 0 },
};

const BTN_RADIUS = 42;   // 按鈕半徑
const STICK_RADIUS = 56; // 搖桿背景半徑
const DEAD_ZONE   = 10;  // 搖桿死區

// 偵測是否觸控裝置
export function detectMobile() {
  touch.isMobile = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  return touch.isMobile;
}

// 讓 main.js 可以取得手機端的虛擬按鍵狀態（合併進 keys）
export function applyTouchToKeys(keys) {
  if (!touch.isMobile) return;
  const IX = 0.866, IY = 0.5;
  // 移動搖桿 → 轉換成世界座標方向給 keys 模擬
  // 直接注入 _touchMoveX / _touchMoveY，在 game.js update 裡讀取
  keys._touchMoveX = touch.moveX;
  keys._touchMoveY = touch.moveY;
  if (touch.ePressed)   { keys['e'] = true; touch.ePressed = false; }
  if (touch.dashPressed){ keys[' '] = true; touch.dashPressed = false; }
}

// ── UI 元素尺寸（由 init 設定） ──────────────────────────
let _W = 0, _H = 0;

// 手機 HUD 元素定義（每幀由 drawMobileHUD 繪製到 canvas 上）
export const mobileLayout = {
  // 左搖桿基準位置（右下後反算到左下）
  moveStick:  { x: 0, y: 0 },   // 由 init 計算
  aimStick:   { x: 0, y: 0 },
  btnQ:       { x: 0, y: 0 },
  btnE:       { x: 0, y: 0 },
  btnDash:    { x: 0, y: 0 },
};

export function initMobile(W, H) {
  _W = W; _H = H;
  const m = mobileLayout;
  const pad = 80;

  // 左搖桿：左下
  m.moveStick.x = pad + STICK_RADIUS;
  m.moveStick.y = H - pad - STICK_RADIUS;

  // 右搖桿（朝向）：右下偏左
  m.aimStick.x  = W - pad - STICK_RADIUS - BTN_RADIUS*2.8 - 24;
  m.aimStick.y  = H - pad - STICK_RADIUS;

  // 右側按鈕：右下角
  const bx = W - pad - BTN_RADIUS;
  m.btnQ.x   = bx - BTN_RADIUS*2.4;
  m.btnQ.y   = H - pad - BTN_RADIUS*3.2;
  m.btnE.x   = bx;
  m.btnE.y   = H - pad - BTN_RADIUS*3.2;
  m.btnDash.x = bx - BTN_RADIUS*1.2;
  m.btnDash.y = H - pad - BTN_RADIUS*0.8;
}

function inCircle(tx, ty, cx, cy, r) {
  return (tx-cx)*(tx-cx)+(ty-cy)*(ty-cy) < r*r;
}

export function onTouchStart(e, state) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const x = t.clientX, y = t.clientY;
    const m = mobileLayout;

    // 左搖桿
    if (inCircle(x,y,m.moveStick.x,m.moveStick.y,STICK_RADIUS+20) && sticks.move.id===null) {
      sticks.move.id=t.identifier; sticks.move.startX=x; sticks.move.startY=y;
      sticks.move.cx=x; sticks.move.cy=y;
      continue;
    }
    // 右搖桿（朝向）
    if (inCircle(x,y,m.aimStick.x,m.aimStick.y,STICK_RADIUS+20) && sticks.aim.id===null) {
      sticks.aim.id=t.identifier; sticks.aim.startX=x; sticks.aim.startY=y;
      sticks.aim.cx=x; sticks.aim.cy=y;
      touch.aimActive=true;
      continue;
    }
    // 按鈕
    if (inCircle(x,y,m.btnQ.x,m.btnQ.y,BTN_RADIUS)) { touch.qHeld=true; continue; }
    if (inCircle(x,y,m.btnE.x,m.btnE.y,BTN_RADIUS)) { touch.ePressed=true; continue; }
    if (inCircle(x,y,m.btnDash.x,m.btnDash.y,BTN_RADIUS)) { touch.dashPressed=true; continue; }
  }
}

export function onTouchMove(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    // 移動搖桿
    if (t.identifier === sticks.move.id) {
      const dx = t.clientX - sticks.move.startX;
      const dy = t.clientY - sticks.move.startY;
      const dist = Math.sqrt(dx*dx+dy*dy);
      const capped = Math.min(dist, STICK_RADIUS);
      sticks.move.cx = sticks.move.startX + (dist>0?dx/dist:0)*capped;
      sticks.move.cy = sticks.move.startY + (dist>0?dy/dist:0)*capped;
      if (dist > DEAD_ZONE) {
        touch.moveX = dx/dist;
        touch.moveY = dy/dist;
      } else {
        touch.moveX = 0; touch.moveY = 0;
      }
    }
    // 朝向搖桿
    if (t.identifier === sticks.aim.id) {
      const dx = t.clientX - sticks.aim.startX;
      const dy = t.clientY - sticks.aim.startY;
      const dist = Math.sqrt(dx*dx+dy*dy);
      const capped = Math.min(dist, STICK_RADIUS);
      sticks.aim.cx = sticks.aim.startX + (dist>0?dx/dist:0)*capped;
      sticks.aim.cy = sticks.aim.startY + (dist>0?dy/dist:0)*capped;
      if (dist > DEAD_ZONE) {
        // 螢幕方向 → 世界角度
        const IX=0.866,IY=0.5;
        const wx=(dx/dist/IX + dy/dist/IY)/2;
        const wy=(dy/dist/IY - dx/dist/IX)/2;
        touch.aimAngle = Math.atan2(wy, wx);
        touch.aimActive = true;
      }
    }
  }
}

export function onTouchEnd(e, state) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const x = t.clientX, y = t.clientY;
    const m = mobileLayout;
    if (t.identifier === sticks.move.id) {
      sticks.move.id=null; touch.moveX=0; touch.moveY=0;
      sticks.move.cx=sticks.move.startX; sticks.move.cy=sticks.move.startY;
    }
    if (t.identifier === sticks.aim.id) {
      sticks.aim.id=null; touch.aimActive=false;
      sticks.aim.cx=sticks.aim.startX; sticks.aim.cy=sticks.aim.startY;
    }
    // Q 放開 → 觸發旋風斬
    if (touch.qHeld && inCircle(x,y,m.btnQ.x,m.btnQ.y,BTN_RADIUS+10)) {
      touch.qHeld=false;
      if (state) state._qReleased=true;
    }
  }
}

// ── 繪製手機 HUD 到 canvas ──────────────────────────────
export function drawMobileHUD(ctx, player, W, H) {
  const m = mobileLayout;

  function drawStick(baseX, baseY, knobX, knobY, label, active) {
    // 背景圓
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(baseX, baseY, STICK_RADIUS, 0, Math.PI*2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#aaaaff'; ctx.lineWidth = 2;
    ctx.stroke();
    // 搖桿點
    ctx.globalAlpha = active ? 0.75 : 0.4;
    ctx.beginPath(); ctx.arc(knobX, knobY, 24, 0, Math.PI*2);
    ctx.fillStyle = '#8866ff'; ctx.fill();
    // label
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px Courier New'; ctx.textAlign='center';
    ctx.fillText(label, baseX, baseY + STICK_RADIUS + 18);
    ctx.restore();
  }

  function drawBtn(cx, cy, label, cdFrac, active, color) {
    ctx.save();
    ctx.globalAlpha = active ? 0.9 : 0.55;
    ctx.beginPath(); ctx.arc(cx, cy, BTN_RADIUS, 0, Math.PI*2);
    ctx.fillStyle = active ? color : '#1a0022'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke();
    // CD 扇形遮罩
    if (cdFrac < 1 && cdFrac > 0) {
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, BTN_RADIUS, -Math.PI/2, -Math.PI/2 + (1-cdFrac)*Math.PI*2);
      ctx.closePath();
      ctx.fillStyle = '#000000'; ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px Courier New'; ctx.textAlign='center';
    ctx.fillText(label, cx, cy + 6);
    ctx.restore();
  }

  // Q 旋風斬預覽（按住時顯示朝向）
  if (touch.qHeld && player && player.whirlCd<=0 && !player.whirlActive) {
    const ISO_X=0.866,ISO_Y=0.5;
    const sa = Math.atan2(
      Math.cos(touch.aimAngle)*ISO_Y+Math.sin(touch.aimAngle)*ISO_Y,
      Math.cos(touch.aimAngle)*ISO_X-Math.sin(touch.aimAngle)*ISO_X
    );
    ctx.save();
    ctx.strokeStyle='#cc88ff'; ctx.lineWidth=2; ctx.setLineDash([10,6]); ctx.globalAlpha=0.5;
    ctx.beginPath(); ctx.moveTo(W/2, H/2);
    ctx.lineTo(W/2+Math.cos(sa)*300, H/2+Math.sin(sa)*300); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 移動搖桿
  drawStick(
    m.moveStick.x, m.moveStick.y,
    sticks.move.id!==null ? sticks.move.cx : m.moveStick.x,
    sticks.move.id!==null ? sticks.move.cy : m.moveStick.y,
    '移動', sticks.move.id!==null
  );
  // 朝向搖桿
  drawStick(
    m.aimStick.x, m.aimStick.y,
    sticks.aim.id!==null ? sticks.aim.cx : m.aimStick.x,
    sticks.aim.id!==null ? sticks.aim.cy : m.aimStick.y,
    '朝向', sticks.aim.id!==null
  );

  // 技能按鈕
  const qReady = player ? player.whirlCd<=0&&!player.whirlActive : true;
  const rageActive = player ? player.rageTimer>0 : false;
  const rageReady  = player ? player.rageCd<=0 : true;
  const dashReady  = player ? player.dashCd<=0 : true;

  drawBtn(m.btnQ.x, m.btnQ.y, 'Q 旋風',
    player ? Math.max(0,1-player.whirlCd/player.whirlCdMax) : 1,
    touch.qHeld || (player&&player.whirlActive), '#aa44ff');

  drawBtn(m.btnE.x, m.btnE.y, 'E 狂怒',
    player ? Math.max(0,1-player.rageCd/player.rageCdMax) : 1,
    rageActive, '#ff8800');

  drawBtn(m.btnDash.x, m.btnDash.y, '閃避',
    player ? Math.max(0,1-player.dashCd/player.dashCdMax) : 1,
    false, '#4488ff');
}
