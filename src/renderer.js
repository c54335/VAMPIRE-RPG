import { ISO_X, ISO_Y, TILE_SIZE, TILE_COLORS, DECOR_COLORS } from './config.js';

export function worldToScreen(wx,wy,player,W,H){
  const cx=W/2,cy=H/2,dx=wx-player.wx,dy=wy-player.wy;
  return{x:cx+dx*ISO_X-dy*ISO_X,y:cy+dx*ISO_Y+dy*ISO_Y};
}
function simpleHash(x,y){let h=(x*374761393+y*1301070537)&0x7fffffff;h=((h>>16)^h)*0x45d9f3b;return(h>>16)^h;}
function drawIsoTile(ctx,wx,wy,color,player,W,H){
  const s=worldToScreen(wx,wy,player,W,H),TW=TILE_SIZE,TH=TILE_SIZE*0.5;
  ctx.beginPath();
  ctx.moveTo(s.x,s.y-TH/2);ctx.lineTo(s.x+TW/2,s.y);
  ctx.lineTo(s.x,s.y+TH/2);ctx.lineTo(s.x-TW/2,s.y);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle='#0d0604';ctx.lineWidth=0.5;ctx.stroke();
}
function worldAngleToScreen(a){
  return Math.atan2(Math.cos(a)*ISO_Y+Math.sin(a)*ISO_Y, Math.cos(a)*ISO_X-Math.sin(a)*ISO_X);
}

function drawBoss(ctx,boss,player,W,H,gameTime){
  const s=worldToScreen(boss.wx,boss.wy,player,W,H),sz=boss.size;
  ctx.save();ctx.translate(s.x,s.y);
  // 光暈
  ctx.save();ctx.globalAlpha=(0.35+Math.sin(gameTime*4)*0.15);
  ctx.beginPath();ctx.arc(0,0,sz*1.7,0,Math.PI*2);
  ctx.fillStyle='#660000';ctx.fill();ctx.restore();
  // windup 特效
  if(boss.phase==='windup_dash'){
    const t=1-boss.phaseTimer/0.7;
    ctx.save();ctx.globalAlpha=t*0.8;
    ctx.beginPath();ctx.arc(0,0,sz*2.2,0,Math.PI*2);
    ctx.strokeStyle='#ff6600';ctx.lineWidth=4+t*6;ctx.setLineDash([8,4]);ctx.stroke();ctx.setLineDash([]);ctx.restore();
  }
  if(boss.phase==='windup_shot'){
    const maxT=boss.shotType==='spread'?0.8:boss.shotType==='triple'?0.6:0.5;
    const t=1-boss.phaseTimer/maxT;
    ctx.save();ctx.globalAlpha=t*0.9;
    ctx.beginPath();ctx.arc(0,0,sz*2,0,Math.PI*2);
    ctx.strokeStyle=boss.shotType==='spread'?'#ff00ff':boss.shotType==='triple'?'#ff8800':'#ff4400';
    ctx.lineWidth=3+t*6;ctx.stroke();ctx.restore();
  }
  // 主體
  ctx.fillStyle=boss.phase==='dashing'?'#ff2200':'#200010';
  ctx.beginPath();ctx.ellipse(0,-sz*0.1,sz*0.72,sz*0.85,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#0a0005';
  ctx.beginPath();ctx.ellipse(0,sz*0.15,sz*0.85,sz*0.5,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1a000a';
  ctx.beginPath();
  ctx.moveTo(-sz*0.8,sz*0.1);ctx.bezierCurveTo(-sz*1.2,sz*0.6,-sz*0.3,sz*0.8,0,sz*0.5);
  ctx.bezierCurveTo(sz*0.3,sz*0.8,sz*1.2,sz*0.6,sz*0.8,sz*0.1);ctx.closePath();ctx.fill();
  ctx.fillStyle='#330022';
  ctx.beginPath();ctx.ellipse(0,-sz*0.65,sz*0.5,sz*0.5,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#550033';
  ctx.beginPath();ctx.moveTo(-sz*0.4,-sz*0.9);ctx.lineTo(-sz*0.2,-sz*1.45);ctx.lineTo(0,-sz*0.85);ctx.fill();
  ctx.beginPath();ctx.moveTo(sz*0.4,-sz*0.9);ctx.lineTo(sz*0.2,-sz*1.45);ctx.lineTo(0,-sz*0.85);ctx.fill();
  // 眼睛
  const ef=Math.sin(gameTime*6)*0.3+0.7;
  ctx.fillStyle=`rgba(255,${boss.phase==='dashing'?150:30},0,${ef})`;
  ctx.shadowColor='#ff2200';ctx.shadowBlur=12;
  ctx.beginPath();ctx.ellipse(-sz*0.22,-sz*0.65,sz*0.14,sz*0.11,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(sz*0.22,-sz*0.65,sz*0.14,sz*0.11,0,0,Math.PI*2);ctx.fill();
  ctx.shadowBlur=0;
  ctx.restore();
}

export function render(ctx,state,W,H,gameTime,mouseAngle){
  const{player,enemies,bossProjectiles,particles,orbs,floatingTexts,boss}=state;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#050208';ctx.fillRect(0,0,W,H);
  if(boss){ctx.fillStyle='rgba(30,0,0,0.2)';ctx.fillRect(0,0,W,H);}

  // ── Tiles ─────────────────────────────────────────────
  const vR=700;
  const sx0=Math.floor((player.wx-vR)/TILE_SIZE)-1,ex0=Math.ceil((player.wx+vR)/TILE_SIZE)+1;
  const sy0=Math.floor((player.wy-vR)/TILE_SIZE)-1,ey0=Math.ceil((player.wy+vR)/TILE_SIZE)+1;
  for(let gy=sy0;gy<=ey0;gy++)for(let gx=sx0;gx<=ex0;gx++){
    const wx=gx*TILE_SIZE,wy=gy*TILE_SIZE,h=simpleHash(gx,gy);
    drawIsoTile(ctx,wx,wy,TILE_COLORS[h%TILE_COLORS.length],player,W,H);
    if((h>>4)%8===0){
      const s=worldToScreen(wx+TILE_SIZE*0.3,wy+TILE_SIZE*0.2,player,W,H);
      ctx.fillStyle=DECOR_COLORS[(h>>8)%DECOR_COLORS.length];
      ctx.beginPath();ctx.ellipse(s.x,s.y,4,7,0,0,Math.PI*2);ctx.fill();
    }
  }

  // ── Q 旋風預覽 ─────────────────────────────────────────
  if(player.whirlCharging&&player.whirlCd<=0&&!player.whirlActive){
    const sa=worldAngleToScreen(player.whirlAimAngle);
    const ps={x:W/2,y:H/2};
    ctx.save();
    // 衝刺路徑
    ctx.strokeStyle='#cc88ff';ctx.lineWidth=3;ctx.setLineDash([10,6]);ctx.globalAlpha=0.5;
    ctx.beginPath();ctx.moveTo(ps.x,ps.y);
    ctx.lineTo(ps.x+Math.cos(sa)*300,ps.y+Math.sin(sa)*300);ctx.stroke();
    ctx.setLineDash([]);
    // 旋風圓圈
    ctx.strokeStyle='#cc88ff';ctx.lineWidth=2;ctx.globalAlpha=0.35;
    ctx.beginPath();ctx.arc(ps.x,ps.y,player.whirlRadius*ISO_X,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }

  // ── 旋風斬特效（進行中）──────────────────────────────
  if(player.whirlActive){
    const ps=worldToScreen(player.wx,player.wy,player,W,H);
    const t=player.whirlTimer/1.5;
    const R=player.whirlRadius*ISO_X;
    ctx.save();
    ctx.globalAlpha=0.25+t*0.2;
    ctx.beginPath();ctx.arc(ps.x,ps.y,R,0,Math.PI*2);
    ctx.fillStyle='rgba(180,80,255,0.3)';ctx.fill();
    // 旋轉線條
    for(let i=0;i<6;i++){
      const a=(i/6)*Math.PI*2+gameTime*6;
      ctx.beginPath();ctx.moveTo(ps.x,ps.y);
      ctx.lineTo(ps.x+Math.cos(a)*R,ps.y+Math.sin(a)*R);
      ctx.strokeStyle=`rgba(200,100,255,${0.4+t*0.4})`;ctx.lineWidth=2;ctx.stroke();
    }
    ctx.globalAlpha=0.6;
    ctx.beginPath();ctx.arc(ps.x,ps.y,R,0,Math.PI*2);
    ctx.strokeStyle='#cc88ff';ctx.lineWidth=2+t*2;ctx.stroke();
    ctx.restore();
  }

  // ── Orbs ─────────────────────────────────────────────
  for(const o of orbs){
    const s=worldToScreen(o.wx,o.wy,player,W,H),pulse=Math.sin(o.t*4)*2;
    ctx.save();ctx.shadowColor='#ffcc00';ctx.shadowBlur=10;
    ctx.beginPath();ctx.arc(s.x,s.y-4,5+pulse,0,Math.PI*2);
    ctx.fillStyle='#ffcc00';ctx.fill();ctx.restore();
  }

  // ── Particles ────────────────────────────────────────
  for(const p of particles){
    const s=worldToScreen(p.wx,p.wy,player,W,H);
    ctx.globalAlpha=p.life/p.maxLife;
    ctx.beginPath();ctx.arc(s.x,s.y,p.size*(p.life/p.maxLife),0,Math.PI*2);
    ctx.fillStyle=`rgb(${p.r},${p.g},${p.b})`;ctx.fill();
  }
  ctx.globalAlpha=1;

  // ── Enemies ───────────────────────────────────────────
  for(const e of enemies){
    const s=worldToScreen(e.wx,e.wy,player,W,H),sz=e.size,iced=e.slowTimer>0;
    ctx.save();ctx.translate(s.x,s.y);
    if(e.type==='tank'){
      ctx.fillStyle=iced?'#88ccff':'#335500';
      ctx.beginPath();ctx.ellipse(0,2,sz*.8,sz*.45,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=iced?'#aaeeff':'#558800';
      ctx.beginPath();ctx.ellipse(0,-sz*.3,sz*.7,sz*.6,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#88ff44';ctx.beginPath();ctx.arc(0,-sz*.6,sz*.25,0,Math.PI*2);ctx.fill();
    }else if(e.type==='fast'){
      ctx.fillStyle=iced?'#88ccff':'#224488';
      ctx.beginPath();ctx.moveTo(0,-sz);ctx.lineTo(sz*.7,sz*.7);ctx.lineTo(-sz*.7,sz*.7);ctx.closePath();ctx.fill();
      ctx.fillStyle='#4488ff';ctx.beginPath();ctx.arc(0,0,sz*.3,0,Math.PI*2);ctx.fill();
    }else if(e.type==='mage'){
      ctx.fillStyle=iced?'#88ccff':'#660066';
      ctx.beginPath();ctx.arc(0,0,sz*.9,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#cc44ff';ctx.globalAlpha=0.6+Math.sin(gameTime*3)*.3;
      ctx.beginPath();ctx.arc(0,0,sz*.5,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    }else{
      ctx.fillStyle=iced?'#88ccff':'#883322';
      ctx.beginPath();ctx.ellipse(0,2,sz*.7,sz*.4,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=iced?'#aaeeff':'#cc5533';
      ctx.beginPath();ctx.ellipse(0,-sz*.3,sz*.6,sz*.55,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ff8844';
      ctx.beginPath();ctx.arc(-sz*.2,-sz*.55,sz*.2,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(sz*.2,-sz*.55,sz*.2,0,Math.PI*2);ctx.fill();
    }
    const hpW=sz*2,hpFrac=e.hp/e.maxHp;
    ctx.fillStyle='#220000';ctx.fillRect(-hpW,-sz-10,hpW*2,4);
    ctx.fillStyle=hpFrac>.5?'#44cc44':hpFrac>.25?'#cccc00':'#cc2222';
    ctx.fillRect(-hpW,-sz-10,hpW*2*hpFrac,4);
    ctx.restore();
  }

  // ── BOSS 投射物 ───────────────────────────────────────
  for(const p of bossProjectiles){
    const s=worldToScreen(p.wx,p.wy,player,W,H);
    ctx.save();ctx.shadowColor=p.color;ctx.shadowBlur=18;
    ctx.beginPath();ctx.arc(s.x,s.y,p.size,0,Math.PI*2);
    ctx.fillStyle=p.color;ctx.fill();
    ctx.beginPath();ctx.arc(s.x,s.y,p.size*0.35,0,Math.PI*2);
    ctx.fillStyle='#fff';ctx.fill();ctx.restore();
  }

  // ── BOSS ─────────────────────────────────────────────
  if(boss) drawBoss(ctx,boss,player,W,H,gameTime);

  // ── Player ───────────────────────────────────────────
  const ps=worldToScreen(player.wx,player.wy,player,W,H);
  ctx.save();ctx.translate(ps.x,ps.y);
  if(player.rageTimer>0){
    ctx.save();ctx.globalAlpha=0.35+Math.sin(gameTime*8)*0.2;
    ctx.beginPath();ctx.arc(0,0,34,0,Math.PI*2);
    ctx.fillStyle='#ff8800';ctx.fill();ctx.restore();
  }
  if(player.dashTimer>0){
    ctx.globalAlpha=player.dashTimer/0.5*0.35;ctx.fillStyle='#8866ff';
    ctx.beginPath();ctx.ellipse(-player.dashVx*.03,-player.dashVy*.03,12,6,0,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;
  }
  if(player.slashAnim>0&&!player.whirlActive){
    const t=player.slashAnim/0.2,sa=worldAngleToScreen(player.slashAngle);
    const SLASH_ARC=Math.PI*0.65,r=player.atkRange*ISO_X*0.85;
    ctx.save();ctx.globalAlpha=t*0.85;
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,sa-SLASH_ARC/2,sa+SLASH_ARC/2);ctx.closePath();
    ctx.fillStyle=(player.rageTimer>0?'rgba(255,180,0,':'rgba(200,100,255,')+(t*0.18)+')';ctx.fill();
    ctx.beginPath();ctx.arc(0,0,r,sa-SLASH_ARC/2,sa+SLASH_ARC/2);
    ctx.strokeStyle=player.rageTimer>0?`rgba(255,220,50,${t*0.9})`:`rgba(220,160,255,${t*0.9})`;
    ctx.lineWidth=3+t*4;ctx.stroke();ctx.restore();
  }
  ctx.fillStyle='#110022';ctx.beginPath();ctx.ellipse(0,4,12,6,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=player.iframes>0?'#aaaaff':'#1a0033';ctx.beginPath();ctx.ellipse(0,2,10,5,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=player.iframes>0?'#ccccff':player.rageTimer>0?'#552200':'#330055';
  ctx.beginPath();ctx.ellipse(0,-6,8,10,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=player.rageTimer>0?'#ff8800':'#cc44ff';
  ctx.shadowColor=player.rageTimer>0?'#ff4400':'#8800ff';ctx.shadowBlur=10;
  ctx.beginPath();ctx.arc(0,-14,5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#550088';ctx.shadowColor='#aa00ff';ctx.shadowBlur=6;
  ctx.beginPath();ctx.moveTo(-10,-18);ctx.lineTo(-4,-28);ctx.lineTo(0,-20);ctx.fill();
  ctx.beginPath();ctx.moveTo(10,-18);ctx.lineTo(4,-28);ctx.lineTo(0,-20);ctx.fill();
  const sa2=worldAngleToScreen(player.slashAngle);
  ctx.save();ctx.rotate(sa2+Math.PI/4);
  ctx.fillStyle=player.slashAnim>0?(player.rageTimer>0?'#ffdd44':'#ffffff'):'#aaaaff';
  ctx.shadowColor=player.rageTimer>0?'#ff8800':'#8866ff';ctx.shadowBlur=player.slashAnim>0?14:4;
  ctx.fillRect(6,-3,22,4);ctx.fillStyle='#886600';ctx.fillRect(3,-5,5,8);
  ctx.restore();ctx.restore();

  ctx.save();ctx.strokeStyle=player.rageTimer>0?'#ff6600':'#cc0033';
  ctx.lineWidth=1;ctx.setLineDash([5,3]);ctx.globalAlpha=0.12;
  ctx.beginPath();ctx.arc(ps.x,ps.y,player.atkRange*ISO_X,0,Math.PI*2);ctx.stroke();
  ctx.restore();ctx.globalAlpha=1;

  // ── 浮動文字 ─────────────────────────────────────────
  for(const ft of floatingTexts){
    const s=worldToScreen(ft.wx,ft.wy,player,W,H);
    ctx.save();ctx.globalAlpha=Math.min(ft.life,1);
    ctx.fillStyle=ft.color;
    ctx.font=ft.big?'bold 18px Courier New':'bold 13px Courier New';
    ctx.textAlign='center';ctx.fillText(ft.text,s.x,s.y);ctx.restore();
  }

  // ── BOSS 警告橫幅 ─────────────────────────────────────
  if(state.bossWarning){
    const t=Math.min(state.bossWarning.timer,1);
    const isDefeat=state.bossWarning.text.includes('擊敗');
    ctx.save();ctx.globalAlpha=t;
    ctx.fillStyle=isDefeat?'rgba(50,30,0,0.85)':'rgba(60,0,0,0.85)';
    ctx.fillRect(0,H/2-55,W,110);
    ctx.fillStyle=isDefeat?'#ffcc00':'#ff2222';
    ctx.font='bold 42px Courier New';ctx.textAlign='center';
    ctx.shadowColor=isDefeat?'#ff8800':'#ff0000';ctx.shadowBlur=20;
    ctx.fillText(state.bossWarning.text,W/2,H/2+16);ctx.restore();
  }

  // ── 受傷紅光邊框 ──────────────────────────────────────
  if(state.damageFlash>0){
    const alpha=Math.min(state.damageFlash,1)*0.55;
    const grad=ctx.createRadialGradient(W/2,H/2,H*0.25,W/2,H/2,H*0.75);
    grad.addColorStop(0,'rgba(200,0,0,0)');
    grad.addColorStop(1,`rgba(220,0,0,${alpha})`);
    ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
  }

  // ── Vignette ─────────────────────────────────────────
  const vg=ctx.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,H*.8);
  vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,0.65)');
  ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
}
