export const ISO_X = 0.866;
export const ISO_Y = 0.5;
export const TILE_SIZE = 80;
export const TILE_COLORS = ['#1a0d08', '#1c0e09', '#180c07', '#160b06'];
export const DECOR_COLORS = ['#2a1505', '#0d1a05', '#1a0500'];

export const ENEMY_CONFIGS = {
  grunt: { hp: 30,  spd: 55,  dmg: 8,  size: 11, r: 255, g: 80,  b: 20  },
  fast:  { hp: 15,  spd: 110, dmg: 5,  size: 8,  r: 40,  g: 100, b: 220 },
  tank:  { hp: 120, spd: 30,  dmg: 18, size: 18, r: 80,  g: 180, b: 30  },
  mage:  { hp: 40,  spd: 40,  dmg: 12, size: 12, r: 200, g: 50,  b: 200 },
};

// maxStack: 最多可選幾次，每次 apply 時 stackKey++ 後判斷
export const UPGRADES = [

  // ══ 普攻流 ══════════════════════════════════════════════
  {
    tag: 'atk', name: '蠻力',
    desc: p => {
      const n = (p._stack_蠻力||0)+1;
      return `普攻傷害 +${n*40}%，範圍 +${n*20}% （${n}/3）`;
    },
    maxStack: 3, stackKey: '_stack_蠻力',
    apply: p => {
      p._stack_蠻力 = (p._stack_蠻力||0)+1;
      p.dmg      *= 1.4;
      p.atkRange *= 1.2;
    },
  },
  {
    tag: 'atk', name: '急速',
    desc: p => {
      const n = (p._stack_急速||0)+1;
      return `攻擊速度 +${n*50}% （${n}/3）`;
    },
    maxStack: 3, stackKey: '_stack_急速',
    apply: p => {
      p._stack_急速 = (p._stack_急速||0)+1;
      p.atkCd *= (1 / 1.5);   // 每次攻速+50%（CD×0.667）
    },
  },
  {
    tag: 'atk', name: '揮舞',
    desc: p => {
      const n = (p._stack_揮舞||0)+1;
      return `攻擊範圍 +${n*50}% （${n}/3）`;
    },
    maxStack: 3, stackKey: '_stack_揮舞',
    apply: p => {
      p._stack_揮舞 = (p._stack_揮舞||0)+1;
      p.atkRange *= 1.5;
    },
  },
  {
    tag: 'atk', name: '致命',
    desc: p => {
      const n = (p._stack_致命||0)+1;
      return `普攻爆擊率 +${n*10}%，爆擊 150% 傷害 （${n}/5）`;
    },
    maxStack: 5, stackKey: '_stack_致命',
    apply: p => {
      p._stack_致命 = (p._stack_致命||0)+1;
      p.critChance = (p.critChance||0) + 0.1;
    },
  },
  {
    tag: 'atk', name: '狂暴',
    desc: p => {
      const n = (p._stack_狂暴||0)+1;
      return `技能期間爆擊傷害 +${n*30}%（基礎 150%→${150+n*30}%） （${n}/5）`;
    },
    maxStack: 5, stackKey: '_stack_狂暴',
    apply: p => {
      p._stack_狂暴  = (p._stack_狂暴||0)+1;
      p.critMult = (p.critMult||1.5) + 0.3;
    },
  },
  {
    tag: 'atk', name: '劍舞',
    desc: p => {
      const n = (p._stack_劍舞||0)+1;
      const threshold = n===1?15 : n===2?10 : 5;
      return `每普攻 ${threshold} 次，對周圍造成傷害 （${n}/3）`;
    },
    maxStack: 3, stackKey: '_stack_劍舞',
    apply: p => {
      p._stack_劍舞 = (p._stack_劍舞||0)+1;
      // threshold 在 game.js 裡讀取 _stack_劍舞 動態計算
    },
  },

  // ══ 技能流 ══════════════════════════════════════════════
  {
    tag: 'skill', name: '颶風之眼',
    desc: p => {
      const n = (p._stack_颶風之眼||0)+1;
      return `旋風斬範圍 +${n*50}%，傷害 +${n*50}% （${n}/3）`;
    },
    maxStack: 3, stackKey: '_stack_颶風之眼',
    apply: p => {
      p._stack_颶風之眼 = (p._stack_颶風之眼||0)+1;
      p.whirlRadius    *= 1.5;
      p._whirlDmgMult   = (p._whirlDmgMult||1) * 1.5;
    },
  },
  {
    tag: 'skill', name: '旋風爆擊',
    desc: p => {
      const n = (p._stack_旋風爆擊||0)+1;
      return `旋風斬爆擊率 +${n*15}%，爆擊 150%+ 傷害 （${n}/4）`;
    },
    maxStack: 4, stackKey: '_stack_旋風爆擊',
    apply: p => {
      p._stack_旋風爆擊 = (p._stack_旋風爆擊||0)+1;
      p.whirlCrit = (p.whirlCrit||0) + 0.15;
    },
  },
  {
    tag: 'skill', name: '急速旋風',
    desc: p => {
      const n = (p._stack_急速旋風||0)+1;
      return `旋風斬 CD -${n*15}% （${n}/3）`;
    },
    maxStack: 3, stackKey: '_stack_急速旋風',
    apply: p => {
      p._stack_急速旋風 = (p._stack_急速旋風||0)+1;
      p.whirlCdMax *= 0.85;
    },
  },
  {
    tag: 'skill', name: '連環旋風',
    desc: p => {
      const n = (p._stack_連環旋風||0)+1;
      return `旋風斬 6 秒內可施放 ${n+1} 次，結束後進冷卻 （${n}/2）`;
    },
    maxStack: 2, stackKey: '_stack_連環旋風',
    apply: p => {
      p._stack_連環旋風 = (p._stack_連環旋風||0)+1;
      p.whirlCharges = (p.whirlCharges||1) + 1;  // 最多 3 次
    },
  },
  {
    tag: 'skill', name: '破甲旋風',
    desc: p => {
      const n = (p._stack_破甲旋風||0)+1;
      return `旋風斬擊中施加 ${n} 層破防，每層受傷 +20%，持續 5 秒 （${n}/3）`;
    },
    maxStack: 3, stackKey: '_stack_破甲旋風',
    apply: p => {
      p._stack_破甲旋風 = (p._stack_破甲旋風||0)+1;
      p.whirlArmorBreak = (p.whirlArmorBreak||0)+1;
    },
  },
  {
    tag: 'skill', name: '衝刺強化',
    desc: p => {
      const n = (p._stack_衝刺強化||0)+1;
      return `旋風斬衝刺速度 +${n*20}% （${n}/3）`;
    },
    maxStack: 3, stackKey: '_stack_衝刺強化',
    apply: p => {
      p._stack_衝刺強化 = (p._stack_衝刺強化||0)+1;
      p._whirlSpeedMult = (p._whirlSpeedMult||1) * 1.2;
    },
  },
];
