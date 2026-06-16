import { ENEMY_CONFIGS, UPGRADES } from './config.js';

export function initPlayer() {
  return {
    wx: 0, wy: 0,
    hp: 100, maxHp: 100,
    spd: 160,
    dmg: 20, atkRange: 180, atkCd: 0.8, atkTimer: 0,
    slowEnemies: false, lifeSteal: 0,
    pickupRange: 60,
    exp: 0, expNeeded: 100, level: 1,
    size: 14, iframes: 0,
    // 普攻
    slashAnim: 0, slashAngle: 0,
    critChance: 0,          // 普攻爆擊率
    critMult: 1.5,          // 爆擊傷害倍率（狂暴可提升）
    // 劍舞
    _swordDanceCount: 0,    // 當前普攻累計次數
    // Q 旋風斬
    whirlCdMax: 6, whirlCd: 0,
    whirlActive: false,
    whirlTimer: 0,
    whirlTickTimer: 0,
    whirlRadius: 120,
    whirlCrit: 0,
    whirlCharging: false,
    whirlAimAngle: 0,
    whirlCharges: 1,        // 連環旋風：可連續施放次數
    _whirlChargesLeft: 0,   // 當前剩餘連放次數（0=未激活）
    _whirlChargeTimer: 0,   // 連放窗口計時 6s
    whirlArmorBreak: 0,     // 破甲層數
    _whirlSpeedMult: 1,     // 衝刺速度倍率
    _whirlDmgMult: 1,
    // E 狂怒
    rageCd: 0, rageCdMax: 20, rageTimer: 0,
    // 閃避
    dashCd: 0, dashCdMax: 2, dashTimer: 0, dashVx: 0, dashVy: 0,
    // 傾向追蹤
    _atkPicks: 0, _skillPicks: 0,
  };
}

export function initState() {
  return {
    player: initPlayer(),
    enemies: [],
    bossProjectiles: [],
    particles: [],
    orbs: [],
    floatingTexts: [],
    kills: 0,
    wave: 1,
    gameTime: 0,
    spawnTimer: 0,
    spawnRate: 1.5,
    boss: null,
    bossDefeated: [],
    bossWarning: null,
    damageFlash: 0,
    _qReleased: false,
  };
}

// ── 工具 ──────────────────────────────────────────────────
export function addParticles(state, wx, wy, n, r, g, b, spdScale = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = (40 + Math.random() * 120) * spdScale;
    state.particles.push({
      wx, wy, vx: Math.cos(a)*spd, vy: Math.sin(a)*spd,
      life: 0.5 + Math.random()*0.4, maxLife: 0.8,
      r, g, b, size: 2 + Math.random()*4,
    });
  }
}

export function addText(state, wx, wy, text, color, big = false) {
  state.floatingTexts.push({ wx, wy, text, color, life: 1.2, big });
}

function isCrit(chance) { return Math.random() < chance; }

// 取得破防加成（目標身上的 armorBreakStacks）
function getArmorMult(e) {
  if (!e.armorBreakStacks || e.armorBreakStacks <= 0) return 1;
  return 1 + e.armorBreakStacks * 0.2;
}

// 更新破防計時
function tickArmorBreak(enemies, boss, dt) {
  for (const e of enemies) {
    if (e.armorBreakTimer > 0) {
      e.armorBreakTimer -= dt;
      if (e.armorBreakTimer <= 0) e.armorBreakStacks = 0;
    }
  }
  if (boss && boss.armorBreakTimer > 0) {
    boss.armorBreakTimer -= dt;
    if (boss.armorBreakTimer <= 0) boss.armorBreakStacks = 0;
  }
}

function applyDmgToEnemy(state, e, idx, baseDmg, critChance, isSkill, extraCritMult) {
  const player = state.player;
  const crit = isCrit(critChance);
  const cm   = extraCritMult !== undefined ? extraCritMult : (player.critMult || 1.5);
  const armorMult = getArmorMult(e);
  const dmg  = (crit ? baseDmg * cm : baseDmg) * armorMult;
  e.hp -= dmg;
  addParticles(state, e.wx, e.wy, crit ? 9 : 5, e.r, e.g, e.b);
  addText(state, e.wx, e.wy - 20,
    (crit ? '💥' : '') + '-' + Math.floor(dmg),
    crit ? '#ffdd00' : (isSkill ? '#cc88ff' : '#ff4444'),
    crit);
  if (player.slowEnemies) e.slowTimer = 1.5;
  if (e.hp <= 0) killEnemy(state, idx);
}

function killEnemy(state, idx) {
  const e = state.enemies[idx];
  const { player } = state;
  state.kills++;
  if (player.lifeSteal > 0) {
    player.hp = Math.min(player.maxHp, player.hp + player.lifeSteal);
    addText(state, player.wx, player.wy - 30, '+' + player.lifeSteal + ' HP', '#44ff44');
  }
  addParticles(state, e.wx, e.wy, 14, e.r, e.g, e.b);
  state.orbs.push({ wx: e.wx, wy: e.wy, val: 10 + (e.type==='tank'?20:0), t: 0 });
  state.enemies.splice(idx, 1);
}

// 劍舞爆發：對玩家周圍所有敵人造成傷害
function triggerSwordDance(state) {
  const { player, boss } = state;
  const RANGE = player.atkRange * 1.2;
  addParticles(state, player.wx, player.wy, 16, 255, 200, 50);
  addText(state, player.wx, player.wy - 50, '⚔ 劍舞！', '#ffcc00', true);
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    const dx = e.wx - player.wx, dy = e.wy - player.wy;
    if (Math.sqrt(dx*dx+dy*dy) < RANGE + e.size) {
      applyDmgToEnemy(state, e, i, player.dmg * 2, player.critChance, false);
    }
  }
  if (boss) {
    const dx = boss.wx-player.wx, dy = boss.wy-player.wy;
    if (Math.sqrt(dx*dx+dy*dy) < RANGE + boss.size) {
      const crit = isCrit(player.critChance);
      const dmg = player.dmg * 2 * (crit ? (player.critMult||1.5) : 1);
      boss.hp -= dmg;
      addParticles(state, boss.wx, boss.wy, 10, 255, 200, 50);
      addText(state, boss.wx, boss.wy-40, (crit?'💥':'')+'-'+Math.floor(dmg), '#ffcc00', crit);
    }
  }
}

// ── 普攻揮劍 ─────────────────────────────────────────────
function doSlash(state, worldAngle) {
  const { player, boss } = state;
  const SLASH_ARC = Math.PI * 0.65;
  player.slashAngle = worldAngle;
  player.slashAnim  = 0.2;

  // 劍舞計數
  if (player._stack_劍舞 > 0) {
    player._swordDanceCount = (player._swordDanceCount || 0) + 1;
    const threshold = player._stack_劍舞 === 1 ? 15 : player._stack_劍舞 === 2 ? 10 : 5;
    if (player._swordDanceCount >= threshold) {
      player._swordDanceCount = 0;
      triggerSwordDance(state);
    }
  }

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    const dx = e.wx - player.wx, dy = e.wy - player.wy;
    if (Math.sqrt(dx*dx+dy*dy) > player.atkRange) continue;
    let diff = Math.atan2(dy,dx) - worldAngle;
    while (diff >  Math.PI) diff -= Math.PI*2;
    while (diff < -Math.PI) diff += Math.PI*2;
    if (Math.abs(diff) > SLASH_ARC/2) continue;
    applyDmgToEnemy(state, e, i, player.dmg, player.critChance, false);
  }
  if (boss) {
    const dx = boss.wx-player.wx, dy = boss.wy-player.wy;
    if (Math.sqrt(dx*dx+dy*dy) <= player.atkRange) {
      let diff = Math.atan2(dy,dx)-worldAngle;
      while (diff >  Math.PI) diff -= Math.PI*2;
      while (diff < -Math.PI) diff += Math.PI*2;
      if (Math.abs(diff) <= SLASH_ARC/2) {
        const crit = isCrit(player.critChance);
        const dmg  = crit ? player.dmg*(player.critMult||1.5) : player.dmg;
        boss.hp -= dmg;
        addParticles(state, boss.wx, boss.wy, 6, 220, 50, 50);
        addText(state, boss.wx, boss.wy-30, (crit?'💥':'')+'-'+Math.floor(dmg), crit?'#ffdd00':'#ff2222', crit);
      }
    }
  }
}

// ── Q 旋風斬 ─────────────────────────────────────────────
function startWhirl(state, angle) {
  const { player } = state;
  const DURATION   = 1.5;
  const BASE_DIST  = 320;
  const speedMult  = player._whirlSpeedMult || 1;
  player.whirlActive    = true;
  player.whirlTimer     = DURATION;
  player.whirlTickTimer = 0;
  player.whirlAimAngle  = angle;
  player._whirlVx = Math.cos(angle) * (BASE_DIST * speedMult / DURATION);
  player._whirlVy = Math.sin(angle) * (BASE_DIST * speedMult / DURATION);

  // 連環旋風：管理 charge 和 CD
  if (player.whirlCharges > 1) {
    if (player._whirlChargesLeft <= 0) {
      // 第一次使用，設定連放窗口
      player._whirlChargesLeft = player.whirlCharges - 1;
      player._whirlChargeTimer = 6;
      player.whirlCd = 0; // 連放期間不進 CD
    } else {
      player._whirlChargesLeft--;
      if (player._whirlChargesLeft <= 0) {
        // 用完所有次數，進冷卻
        player.whirlCd = player.whirlCdMax;
        player._whirlChargeTimer = 0;
      }
    }
  } else {
    player.whirlCd = player.whirlCdMax;
  }

  addParticles(state, player.wx, player.wy, 12, 180, 80, 255);
}

function tickWhirl(state, dt) {
  const { player, boss } = state;
  if (!player.whirlActive) return;

  player.wx += player._whirlVx * dt;
  player.wy += player._whirlVy * dt;
  player.whirlTimer     -= dt;
  player.whirlTickTimer -= dt;

  if (player.whirlTickTimer <= 0) {
    player.whirlTickTimer = 0.5;
    const mult    = player._whirlDmgMult || 1;
    const cm      = player.critMult || 1.5;   // 狂暴提升的爆擊倍率

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      const dx = e.wx-player.wx, dy = e.wy-player.wy;
      if (Math.sqrt(dx*dx+dy*dy) < player.whirlRadius + e.size) {
        // 破甲
        if (player.whirlArmorBreak > 0) {
          e.armorBreakStacks = (e.armorBreakStacks||0) + player.whirlArmorBreak;
          e.armorBreakTimer  = 5;
        }
        applyDmgToEnemy(state, e, i, player.dmg*1.2*mult, player.whirlCrit, true, cm);
      }
    }
    if (boss) {
      const dx = boss.wx-player.wx, dy = boss.wy-player.wy;
      if (Math.sqrt(dx*dx+dy*dy) < player.whirlRadius + boss.size) {
        if (player.whirlArmorBreak > 0) {
          boss.armorBreakStacks = (boss.armorBreakStacks||0) + player.whirlArmorBreak;
          boss.armorBreakTimer  = 5;
        }
        const armorMult = 1 + (boss.armorBreakStacks||0)*0.2;
        const crit = isCrit(player.whirlCrit);
        const dmg  = player.dmg*1.2*mult * (crit ? cm : 1) * armorMult;
        boss.hp -= dmg;
        addParticles(state, boss.wx, boss.wy, 8, 180, 80, 255);
        addText(state, boss.wx, boss.wy-30, (crit?'💥':'')+'-'+Math.floor(dmg), '#cc88ff', crit);
      }
    }
    // 旋風粒子
    const R = player.whirlRadius;
    for (let i=0;i<8;i++){
      const a=(i/8)*Math.PI*2+state.gameTime*4;
      addParticles(state,player.wx+Math.cos(a)*R*0.7,player.wy+Math.sin(a)*R*0.7,2,180,80,255);
    }
  }

  if (player.whirlTimer <= 0) {
    player.whirlActive = false;
    player.whirlTimer  = 0;
  }
}

// ── 小怪生成 ─────────────────────────────────────────────
function spawnEnemy(state) {
  const { player, wave } = state;
  const angle = Math.random()*Math.PI*2;
  const dist  = 480 + Math.random()*200;
  const wx = player.wx + Math.cos(angle)*dist;
  const wy = player.wy + Math.sin(angle)*dist;
  const types = ['grunt','fast','tank','mage'];
  let count = 1;
  if (state.gameTime > 30)  count = 2;
  if (state.gameTime > 90)  count = 3;
  if (state.gameTime > 180) count = 4;
  const type = types[Math.floor(Math.random()*count)];
  const c = ENEMY_CONFIGS[type];
  state.enemies.push({
    wx, wy, type,
    hp:    c.hp  + wave*(type==='tank'?25:type==='grunt'?8:6),
    maxHp: c.hp  + wave*(type==='tank'?25:type==='grunt'?8:6),
    spd:   c.spd + wave*(type==='fast'?5:type==='grunt'?3:1),
    dmg: c.dmg, size: c.size, r: c.r, g: c.g, b: c.b,
    iframes: 0, slowTimer: 0,
  });
}

// ── BOSS ─────────────────────────────────────────────────
function spawnBoss(state) {
  const { player, wave } = state;
  const angle = Math.random()*Math.PI*2;
  const wx = player.wx + Math.cos(angle)*600;
  const wy = player.wy + Math.sin(angle)*600;
  const bossHp = (800 + wave*200) * 2;    // ×2 血量
  state.boss = {
    wx, wy, hp: bossHp, maxHp: bossHp,
    spd: 110,                              // 更快
    dmg: 40, size: 36,
    r: 220, g: 30, b: 30,
    phase: 'chase', phaseTimer: 0,
    actionTimer: 2.0,                      // 更短的行動間隔
    dashVx: 0, dashVy: 0,
    wave, animT: 0, shotType: 'single',
  };
  state.bossWarning = { text: '⚠ BOSS 出現！', timer: 2.5 };
  addParticles(state, wx, wy, 30, 220, 30, 30, 1.5);
}

function bossShoot(state, count, spd, dmg, color) {
  const boss = state.boss;
  const { player } = state;
  const baseAngle = Math.atan2(player.wy-boss.wy, player.wx-boss.wx);
  if (count === 1) {
    state.bossProjectiles.push({
      wx: boss.wx, wy: boss.wy,
      vx: Math.cos(baseAngle)*spd, vy: Math.sin(baseAngle)*spd,
      dmg, life: 4, size: 12, color,
    });
  } else {
    const spread = Math.PI*0.5;
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i-(count-1)/2)*(spread/(count-1));
      state.bossProjectiles.push({
        wx: boss.wx, wy: boss.wy,
        vx: Math.cos(a)*spd, vy: Math.sin(a)*spd,
        dmg, life: 4, size: 12, color,
      });
    }
  }
}

function updateBoss(state, dt) {
  const boss = state.boss;
  const { player } = state;
  if (!boss) return;
  boss.animT += dt;

  const dx = player.wx-boss.wx, dy = player.wy-boss.wy;
  const dist = Math.sqrt(dx*dx+dy*dy);

  boss.phaseTimer  -= dt;
  boss.actionTimer -= dt;

  const hpFrac = boss.hp / boss.maxHp;

  switch (boss.phase) {
    case 'chase': {
      if (dist > 0) { boss.wx += (dx/dist)*boss.spd*dt; boss.wy += (dy/dist)*boss.spd*dt; }
      if (dist < boss.size+player.size && player.iframes <= 0) {
        player.hp -= boss.dmg*dt*2; player.iframes = 0.25;
        state.damageFlash = 0.3;
        addParticles(state, player.wx, player.wy, 5, 255, 0, 0);
        addText(state, player.wx, player.wy-30, '-'+Math.floor(boss.dmg*dt*2*10), '#ff0000');
      }
      if (boss.actionTimer <= 0) {
        // HP越低出招越頻繁
        const actions = hpFrac > 0.66
          ? ['dash','shot','shot']
          : hpFrac > 0.33
          ? ['dash','dash','shot','spread']
          : ['dash','dash','spread','spread','triple'];
        const action = actions[Math.floor(Math.random()*actions.length)];
        if (action === 'dash') {
          boss.phase='windup_dash'; boss.phaseTimer=0.7;
          boss.dashTargetX=player.wx; boss.dashTargetY=player.wy;
          state.bossWarning={text:'⚡ 衝刺！', timer:0.7};
          addParticles(state,boss.wx,boss.wy,10,255,120,0);
        } else if (action === 'shot') {
          boss.phase='windup_shot'; boss.phaseTimer=0.5; boss.shotType='single';
          state.bossWarning={text:'☠ 遠程攻擊！', timer:0.5};
        } else if (action === 'spread') {
          boss.phase='windup_shot'; boss.phaseTimer=0.8; boss.shotType='spread';
          state.bossWarning={text:'💀 散射！', timer:0.8};
          addParticles(state,boss.wx,boss.wy,8,200,0,200);
        } else if (action === 'triple') {
          boss.phase='windup_shot'; boss.phaseTimer=0.6; boss.shotType='triple';
          state.bossWarning={text:'🔱 三連射！', timer:0.6};
        }
        boss.actionTimer = (1.2 + Math.random()*1.2) * (0.4 + hpFrac*0.6);
      }
      break;
    }
    case 'windup_dash': {
      boss.wx += (Math.random()-0.5)*5; boss.wy += (Math.random()-0.5)*5;
      if (boss.phaseTimer <= 0) {
        const tdx=boss.dashTargetX-boss.wx, tdy=boss.dashTargetY-boss.wy;
        const td=Math.sqrt(tdx*tdx+tdy*tdy)||1;
        boss.dashVx=(tdx/td)*900; boss.dashVy=(tdy/td)*900;
        boss.phase='dashing'; boss.phaseTimer=0.4;
      }
      break;
    }
    case 'dashing': {
      boss.wx += boss.dashVx*dt; boss.wy += boss.dashVy*dt;
      if (dist < boss.size+player.size && player.iframes<=0) {
        player.hp -= boss.dmg*3*dt*2; player.iframes=0.4;
        state.damageFlash=0.4;
        addParticles(state,player.wx,player.wy,10,255,60,0);
        addText(state, player.wx, player.wy-40, '-'+Math.floor(boss.dmg*3*dt*2*10), '#ff4400', true);
      }
      if (boss.phaseTimer<=0) { boss.dashVx=0; boss.dashVy=0; boss.phase='chase'; }
      break;
    }
    case 'windup_shot': {
      if (boss.phaseTimer<=0) {
        if (boss.shotType==='single') {
          // 3連發
          for (let i=0;i<3;i++) setTimeout(()=>{ if(state.boss) bossShoot(state,1,380,22,'#ff4400'); },i*180);
        } else if (boss.shotType==='spread') {
          bossShoot(state,5,320,18,'#ff00ff');
          const N=10;
          for (let i=0;i<N;i++) {
            const a=(i/N)*Math.PI*2;
            state.bossProjectiles.push({ wx:boss.wx,wy:boss.wy, vx:Math.cos(a)*280,vy:Math.sin(a)*280, dmg:15,life:4,size:11,color:'#ff44ff' });
          }
        } else if (boss.shotType==='triple') {
          // 快速三連追蹤
          for (let i=0;i<3;i++) setTimeout(()=>{ if(state.boss) bossShoot(state,3,350,20,'#ff8800'); },i*150);
        }
        boss.phase='chase'; boss.phaseTimer=0;
      }
      break;
    }
  }

  if (boss.hp<=0) {
    state.bossDefeated.push(boss.wave);
    addParticles(state,boss.wx,boss.wy,50,220,50,50,2);
    for (let i=0;i<20;i++) {
      const a=Math.random()*Math.PI*2, d=Math.random()*80;
      state.orbs.push({wx:boss.wx+Math.cos(a)*d,wy:boss.wy+Math.sin(a)*d,val:80,t:0});
    }
    addText(state,boss.wx,boss.wy-50,'★ BOSS 擊敗！','#ffcc00');
    state.bossWarning={text:'★ BOSS 擊敗！', timer:3};
    state.boss=null;
  }
}

// ── 升級加權池 ──────────────────────────────────────────
export function buildUpgradePool(player, alreadyPicked) {
  const atkLeaning   = player._atkPicks  > player._skillPicks;
  const skillLeaning = player._skillPicks > player._atkPicks;

  const pool = [];
  for (const u of UPGRADES) {
    // unique 只能選一次
    if (u.unique && alreadyPicked.has(u.name)) continue;
    // maxStack 限制：用 stackKey 計數已選次數
    if (u.maxStack && u.stackKey) {
      const current = player[u.stackKey] || 0;
      if (current >= u.maxStack) continue;
    }
    let weight = 10;
    if (u.tag === 'atk'   && atkLeaning)   weight = 22;
    if (u.tag === 'skill' && skillLeaning)  weight = 22;
    if (u.tag === 'general') weight = 12;
    for (let i=0; i<weight; i++) pool.push(u);
  }
  // 若 pool 太空（所有升級都滿了），直接回傳空陣列
  return pool;
}

// ── 主更新 ────────────────────────────────────────────────
export function update(state, dt, keys, mouseAngle, onLevelUp, onDeath) {
  const { player } = state;
  state.gameTime += dt;
  state.wave = 1 + Math.floor(state.gameTime/30);

  // 受傷閃紅衰減
  if (state.damageFlash > 0) state.damageFlash -= dt*3;

  // 破防計時
  tickArmorBreak(state.enemies, state.boss, dt);

  if (state.bossWarning) {
    state.bossWarning.timer -= dt;
    if (state.bossWarning.timer<=0) state.bossWarning=null;
  }

  // BOSS 觸發
  const bossTrigger = state.wave>=5 && state.wave%5===0;
  const alreadySpawned = state.bossDefeated.includes(state.wave)||(state.boss&&state.boss.wave===state.wave);
  if (bossTrigger && !alreadySpawned && !state.boss) {
    spawnBoss(state); state.enemies=[];
  }

  // 小怪生成
  if (!state.boss) {
    state.spawnRate = Math.max(0.2, 1.5-state.wave*0.1);
    const sc = Math.min(Math.floor(1+state.wave*0.5),10);
    state.spawnTimer -= dt;
    if (state.spawnTimer<=0) { state.spawnTimer=state.spawnRate; for(let i=0;i<sc;i++) spawnEnemy(state); }
  }

  // ── 閃避 ──────────────────────────────────────────────
  if (player.dashCd>0) player.dashCd -= dt;
  if (player.dashTimer>0) {
    player.dashTimer -= dt; player.iframes=player.dashTimer;
    player.wx += player.dashVx*dt; player.wy += player.dashVy*dt;
    if (player.dashTimer<=0) { player.dashVx=0; player.dashVy=0; }
  }

  // ── 移動（旋風斬期間鎖定 WASD）─────────────────────────
  // WASD 對應螢幕方向，逆等距投影轉回世界座標
  // 螢幕右 = 世界 (+x+y)，螢幕左 = 世界 (-x-y)
  // 螢幕上 = 世界 (-x+y)，螢幕下 = 世界 (+x-y)  (各除以 sqrt(2) 正規化)
  let mx=0,my=0;
  if (player.dashTimer<=0 && !player.whirlActive) {
    let sx=0,sy=0; // 螢幕方向輸入
    if (keys['ArrowLeft'] ||keys['a']||keys['A']) sx-=1;
    if (keys['ArrowRight']||keys['d']||keys['D']) sx+=1;
    if (keys['ArrowUp']   ||keys['w']||keys['W']) sy-=1;
    if (keys['ArrowDown'] ||keys['s']||keys['S']) sy+=1;
    // 逆等距：螢幕 (sx,sy) → 世界 (mx,my)
    // 等距正向: screen_x = (wx-wy)*ISO_X, screen_y = (wx+wy)*ISO_Y
    // 逆推:     wx = (sx/ISO_X + sy/ISO_Y) / 2
    //           wy = (sy/ISO_Y - sx/ISO_X) / 2
    const IX=0.866, IY=0.5;
    mx = (sx/IX + sy/IY) / 2;
    my = (sy/IY - sx/IX) / 2;
    const ml=Math.sqrt(mx*mx+my*my);
    if (ml>0){mx/=ml;my/=ml;}
    player.wx += mx*player.spd*dt; player.wy += my*player.spd*dt;
    if (keys[' ']&&player.dashCd<=0) {
      keys[' ']=false;
      player.dashCd=player.dashCdMax; player.dashTimer=0.5;
      const DS=520;
      if(ml>0){player.dashVx=mx*DS;player.dashVy=my*DS;}
      else{player.dashVx=Math.cos(mouseAngle)*DS;player.dashVy=Math.sin(mouseAngle)*DS;}
      addParticles(state,player.wx,player.wy,10,180,100,255);
    }
  }
  if (player.iframes>0&&player.dashTimer<=0) player.iframes -= dt;

  // ── E 狂怒 ─────────────────────────────────────────────
  if (player.rageCd>0) player.rageCd -= dt;
  if (player.rageTimer>0) {
    player.rageTimer -= dt;
    if (player.rageTimer<=0) {
      player._rageAtkCd&&(player.atkCd=player._rageAtkCd);
      addText(state,player.wx,player.wy-40,'狂怒結束','#ff6600');
    }
  }
  if (keys['e']||keys['E']) {
    keys['e']=keys['E']=false;
    if (player.rageCd<=0) {
      player._rageAtkCd=player.atkCd;
      player.atkCd=player.atkCd*(1/1.5);
      player.rageTimer=10; player.rageCd=player.rageCdMax;
      addParticles(state,player.wx,player.wy,16,255,120,0);
      addText(state,player.wx,player.wy-40,'⚡ 狂怒！','#ff8800');
    }
  }

  // ── Q 旋風斬 ─────────────────────────────────────────
  if (player.whirlCd>0) player.whirlCd -= dt;
  // 連環旋風窗口倒數
  if (player._whirlChargeTimer>0) {
    player._whirlChargeTimer -= dt;
    if (player._whirlChargeTimer<=0 && player._whirlChargesLeft>0) {
      // 窗口過期，剩餘次數作廢，進入冷卻
      player._whirlChargesLeft = 0;
      player.whirlCd = player.whirlCdMax;
    }
  }
  player.whirlCharging = !!(keys['q']||keys['Q']);
  player.whirlAimAngle = mouseAngle;

  if (player.whirlActive) {
    tickWhirl(state, dt);
  } else if (state._qReleased) {
    state._qReleased = false;
    const canUse = (player.whirlCd<=0) || (player._whirlChargesLeft>0 && player._whirlChargeTimer>0);
    if (canUse && !player.whirlActive) {
      startWhirl(state, player.whirlAimAngle);
    }
  } else {
    state._qReleased = false;
  }

  // ── 普攻 ───────────────────────────────────────────────
  player.atkTimer -= dt;
  if (player.atkTimer<=0) { player.atkTimer=player.atkCd; doSlash(state,mouseAngle); }
  if (player.slashAnim>0) player.slashAnim -= dt;

  // ── BOSS AI ───────────────────────────────────────────
  updateBoss(state, dt);

  // ── BOSS 投射物 ───────────────────────────────────────
  for (let i=state.bossProjectiles.length-1;i>=0;i--) {
    const p=state.bossProjectiles[i];
    p.wx+=p.vx*dt; p.wy+=p.vy*dt; p.life-=dt;
    if (p.life<=0){state.bossProjectiles.splice(i,1);continue;}
    const dx=player.wx-p.wx,dy=player.wy-p.wy;
    if (Math.sqrt(dx*dx+dy*dy)<player.size+p.size&&player.iframes<=0) {
      player.hp -= p.dmg; player.iframes=0.35;
      state.damageFlash=0.4;
      addParticles(state,player.wx,player.wy,6,255,80,0);
      addText(state,player.wx,player.wy-30,'-'+Math.floor(p.dmg),'#ff4400',true);
      state.bossProjectiles.splice(i,1);
    }
  }

  // ── 小怪 AI ───────────────────────────────────────────
  for (const e of state.enemies) {
    const spdMod=e.slowTimer>0?0.5:1;
    if (e.slowTimer>0) e.slowTimer -= dt;
    const dx=player.wx-e.wx,dy=player.wy-e.wy;
    const dist=Math.sqrt(dx*dx+dy*dy);
    if (dist>0){e.wx+=(dx/dist)*e.spd*spdMod*dt;e.wy+=(dy/dist)*e.spd*spdMod*dt;}
    if (dist<player.size+e.size&&player.iframes<=0) {
      const dmg=e.dmg*dt*2;
      player.hp -= dmg; player.iframes=0.3;
      state.damageFlash=Math.max(state.damageFlash,0.25);
      addParticles(state,player.wx,player.wy,3,200,0,0);
      addText(state,player.wx,player.wy-24,'-'+Math.floor(dmg*10),'#ff4444');
    }
  }

  // ── 經驗球 ────────────────────────────────────────────
  for (let i=state.orbs.length-1;i>=0;i--) {
    const o=state.orbs[i]; o.t+=dt;
    const dx=player.wx-o.wx,dy=player.wy-o.wy;
    const dist=Math.sqrt(dx*dx+dy*dy);
    if (dist<player.pickupRange){o.wx+=(dx/dist)*300*dt;o.wy+=(dy/dist)*300*dt;}
    if (dist<player.size+10) {
      player.exp+=o.val; state.orbs.splice(i,1);
      if (player.exp>=player.expNeeded) {
        player.exp-=player.expNeeded;
        player.expNeeded=Math.floor(player.expNeeded*1.4);
        player.level++; onLevelUp(); return;
      }
    }
  }

  // ── 粒子 + 浮動文字 ──────────────────────────────────
  for (let i=state.particles.length-1;i>=0;i--) {
    const p=state.particles[i]; p.life-=dt;
    p.wx+=p.vx*dt;p.wy+=p.vy*dt;p.vx*=0.92;p.vy*=0.92;
    if (p.life<=0) state.particles.splice(i,1);
  }
  for (let i=state.floatingTexts.length-1;i>=0;i--) {
    const ft=state.floatingTexts[i]; ft.wy-=50*dt; ft.life-=dt;
    if (ft.life<=0) state.floatingTexts.splice(i,1);
  }

  if (player.hp<=0){player.hp=0;onDeath();}
}
