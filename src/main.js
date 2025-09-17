(() => {
  const GAME_W = 960, GAME_H = 540;

  // -------- Settings bridge --------
  function getGP() {
    const d = {
      startingLives: 3,
      enemyCount: 10,
      enemySpeed: 120,
      enemySpeedGrowth: 1.08,
      proximityAlertEnabled: true,
      proximityRadius: 140,
      onionsPerLevel: 8,
      bulletSpeed: 520,
      fireCooldownMs: 180,
      onionMove: true,
      onionSpeed: 80,
      bulletWidth: 4,
      bulletHeight: 4,
      minEnemySpawnDist: 160,
      fireLinesMax: 8,
      miniBossRevives: 10,
      startFirePatternDeg: [0] // starting spread in degrees (e.g., [0], [0,15,-15], [-10,10])
    };
    const live = (window.GAME_SETTINGS || {}).gameplay || {};
    return Object.assign({}, d, live);
  }
  const SCORE_ENDPOINT = (window.GAME_SETTINGS || {}).persistence?.scoreEndpoint || '/api/score';

  // ============================== BOOT ==============================
  class Boot extends Phaser.Scene {
    constructor(){ super('boot'); }
    preload(){
      const AS = Object.assign({
        background:'', player:'assets/ship.png', enemy:'assets/alien.png',
        onion:'assets/onion.png', goldOnion:'assets/gold-onion.png',
        darkTomato:'assets/dark-tomato.png', miniBoss:'assets/mini-boss.png'
      }, (window.GAME_SETTINGS||{}).assets||{});

      if (AS.background) this.load.image('bg_img', AS.background);
      this.load.image('player_img', AS.player);
      this.load.image('enemy_img', AS.enemy);
      this.load.image('onion_img', AS.onion);
      if (AS.goldOnion)  this.load.image('gold_onion_img', AS.goldOnion);
      if (AS.darkTomato) this.load.image('dark_tomato_img', AS.darkTomato);
      if (AS.miniBoss)   this.load.image('mini_boss_img', AS.miniBoss);

      // Procedural fallbacks + bullet texture from settings
      const g=this.make.graphics({x:0,y:0,add:false});
      const bg=this.make.graphics({x:0,y:0,add:false});

      // bg
      bg.fillStyle(0x050914,1).fillRect(0,0,GAME_W,GAME_H);
      for(let i=0;i<200;i++){
        bg.fillStyle(0xffffff, Phaser.Math.FloatBetween(.2,1))
          .fillCircle(Phaser.Math.Between(0,GAME_W), Phaser.Math.Between(0,GAME_H), Phaser.Math.Between(1,2));
      }
      bg.generateTexture('bg_proc',GAME_W,GAME_H); bg.clear();

      // player
      g.fillStyle(0x50ffd6,1).fillTriangle(0,14,18,9,0,4);
      g.lineStyle(2,0x0b1220).strokeTriangle(0,14,18,9,0,4);
      g.generateTexture('player_proc',20,18); g.clear();

      // enemy
      g.fillStyle(0xff6b6b,1).fillEllipse(12,10,22,12);
      g.lineStyle(2,0x3a0b0b,1).strokeEllipse(12,10,22,12);
      g.generateTexture('enemy_proc',24,20); g.clear();

      // onion
      g.fillStyle(0xffd54d,1).fillCircle(10,12,8);
      g.lineStyle(2,0x8a6d00,1).strokeCircle(10,12,8);
      g.lineStyle(2,0x3da35d,1).beginPath(); g.moveTo(10,4); g.lineTo(10,0); g.strokePath();
      g.generateTexture('onion_proc',20,20); g.clear();

      // bullet (from settings)
      const gp = (window.GAME_SETTINGS && window.GAME_SETTINGS.gameplay) || {};
      const BW = Math.max(1, gp.bulletWidth ?? 4);
      const BH = Math.max(1, gp.bulletHeight ?? 4);
      g.fillStyle(0xffffff,1).fillRect(0,0,BW,BH);
      g.generateTexture('bullet',BW,BH); g.clear();

      // golden onion
      g.fillStyle(0xffee66,1).fillCircle(10,12,8);
      g.lineStyle(2,0x9b7e00,1).strokeCircle(10,12,8);
      g.generateTexture('gold_onion_proc',20,20); g.clear();

      // dark tomato
      g.fillStyle(0x2b0b0b,1).fillEllipse(12,10,24,18);
      g.lineStyle(2,0x000000,1).strokeEllipse(12,10,24,18);
      g.generateTexture('dark_tomato_proc',28,22); g.clear();

      // mini-boss
      g.fillStyle(0x9133ff,1).fillEllipse(24,18,44,30);
      g.lineStyle(3,0x2b0b5a,1).strokeEllipse(24,18,44,30);
      g.generateTexture('mini_boss_proc',48,36); g.clear();
    }
    create(){ this.scene.start('menu'); }
  }

  // ============================== MENU ==============================
  class Menu extends Phaser.Scene{
    constructor(){ super('menu'); }
    create(){
      const bgKey=this.textures.exists('bg_img')?'bg_img':'bg_proc';
      this.add.image(0,0,bgKey).setOrigin(0);
      window.__UI__?.setHUD({score:0,level:1,enemies:0,lives:0});
    }
  }

  // ============================== GAME ==============================
  class Game extends Phaser.Scene{
    constructor(){ super('game'); }
    init(d){ this.level=d.level||1; }

    create(){
      this.GP=getGP();
      this.SC=Object.assign({ onionPoints:10, enemyPoints:25, levelClearBonus:50 }, (window.GAME_SETTINGS||{}).scoring||{});
      this.score=0; this.lives=this.GP.startingLives; this.enemiesDestroyed=0;

      // Fire pattern from settings (degrees → radians)
      const startDeg = Array.isArray(this.GP.startFirePatternDeg) && this.GP.startFirePatternDeg.length ? this.GP.startFirePatternDeg : [0];
      this.fireAngles = startDeg.map(d => d * Phaser.Math.DEG_TO_RAD);

      const bgKey=this.textures.exists('bg_img')?'bg_img':'bg_proc';
      this.add.image(0,0,bgKey).setOrigin(0);

      this.physics.world.setBounds(0,0,GAME_W,GAME_H);
      this.physics.world.gravity.y=0;

      this.enemies = this.physics.add.group();
      this.chasers = this.physics.add.group();      // DarkTomato
      this.boss    = this.physics.add.group({ maxSize: 1 }); // mini-boss
      this.bullets = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, maxSize: 800 });
      this.onions  = this.physics.add.group();

      const pKey=this.textures.exists('player_img')?'player_img':'player_proc';
      this.player=this.physics.add.image(80,GAME_H/2,pKey).setCollideWorldBounds(true);

      this.cursors=this.input.keyboard.createCursorKeys();
      this.keys=this.input.keyboard.addKeys({W:'W',A:'A',S:'S',D:'D'});

      // Collisions/overlaps
      this.physics.add.overlap(this.player, this.enemies, () => this.hitPlayer());
      this.physics.add.overlap(this.player, this.chasers, () => this.hitPlayer());
      this.physics.add.overlap(this.player, this.boss,    () => this.hitPlayer());
      this.physics.add.overlap(this.bullets, this.enemies, (b,e)=>{ b.destroy(); this.killEnemy(e); });
      this.physics.add.overlap(this.bullets, this.chasers, (b,c)=>{ b.destroy(); this.killEnemy(c); });
      this.physics.add.overlap(this.bullets, this.boss,    (b,bo)=>{ b.destroy(); this.hitBoss(bo); });

      this.alertGfx=this.add.graphics().setDepth(5);

      // Spawns
      this.spawnEnemies();
      this.spawnChasers();
      this.spawnOnions();
      this.spawnGoldenIfEligible();
      this.spawnMiniBoss();

      this.events.on('postupdate',()=>window.__UI__?.setHUD({
        level:this.level, score:this.score, lives:this.lives,
        enemies: this.enemies.countActive(true)
               + this.chasers.countActive(true)
               + this.boss.countActive(true)
      }));
    }

    // ---------- level gating ----------
    isGoldenLevel(level){ return level >= 2 && ((level - 2) % 3 === 0); }
    isTomatoLevel(level){ return level >= 4 && ((level - 4) % 5 === 0); }
    isBossLevel(level){ return level >= 10 && (level % 10 === 0); }

    // ---------- spawners ----------
    spawnEnemies(){
      this.enemies.clear(true,true);
      const count=Math.round(this.GP.enemyCount*Math.pow(this.GP.enemySpeedGrowth,this.level-1));
      const base=this.GP.enemySpeed*Math.pow(this.GP.enemySpeedGrowth,this.level-1);
      const eKey=this.textures.exists('enemy_img')?'enemy_img':'enemy_proc';
      const px=this.player.x, py=this.player.y;
      const minD=Math.max(0,this.GP.minEnemySpawnDist??160), minD2=minD*minD;

      for(let i=0;i<count;i++){
        let x,y,tries=0;
        do{
          x=Phaser.Math.Between(40,GAME_W-40);
          y=Phaser.Math.Between(40,GAME_H-40);
          tries++;
          if(tries>40){ x=(x<px)?40:GAME_W-40; y=(y<py)?40:GAME_H-40; break; }
        } while(((x-px)*(x-px)+(y-py)*(y-py))<minD2);

        const e=this.enemies.create(x,y,eKey);
        const ang=Phaser.Math.FloatBetween(0,Math.PI*2);
        e.setVelocity(Math.cos(ang)*base, Math.sin(ang)*base)
         .setBounce(1,1).setCollideWorldBounds(true);
      }

      if (this.enemyTimer) this.enemyTimer.remove(false);
      this.enemyTimer=this.time.addEvent({
        delay:1500, loop:true, callback:()=>{
          const base2=base*Phaser.Math.FloatBetween(0.6,1.2);
          this.enemies.getChildren().forEach(e=>{
            if(!e.active) return;
            const ang=Phaser.Math.FloatBetween(0,Math.PI*2);
            e.setVelocity(Math.cos(ang)*base2, Math.sin(ang)*base2);
          });
        }
      });
    }

    spawnChasers(){
      this.chasers.clear(true,true);
      if (!this.isTomatoLevel(this.level)) return;

      const key=this.textures.exists('dark_tomato_img')?'dark_tomato_img':'dark_tomato_proc';
      const px=this.player.x, py=this.player.y;
      const minD=Math.max(250, this.GP.minEnemySpawnDist??160); // ≥ 250px
      const minD2=minD*minD;

      const count=1;
      for(let i=0;i<count;i++){
        let x,y,tries=0;
        do{
          x=Phaser.Math.Between(40,GAME_W-40);
          y=Phaser.Math.Between(40,GAME_H-40);
          tries++;
          if(tries>40){ x=(x<px)?40:GAME_W-40; y=(y<py)?40:GAME_H-40; break; }
        } while(((x-px)*(x-px)+(y-py)*(y-py))<minD2);

        const c=this.chasers.create(x,y,key).setDepth(2);
        c.setCollideWorldBounds(true).setBounce(1,1).setData('isChaser',true);
      }
    }

    spawnOnions(){
      this.onions.clear(true,true);
      const move=!!this.GP.onionMove, spd=this.GP.onionSpeed??80;
      const oKey=this.textures.exists('onion_img')?'onion_img':'onion_proc';

      for(let i=0;i<this.GP.onionsPerLevel;i++){
        const x=Phaser.Math.Between(160,GAME_W-40), y=Phaser.Math.Between(60,GAME_H-60);
        const o=this.onions.create(x,y,oKey).setDepth(2);
        if (move){
          o.setCollideWorldBounds(true).setBounce(1,1);
          const ang=Phaser.Math.FloatBetween(0,Math.PI*2);
          o.setVelocity(Math.cos(ang)*spd, Math.sin(ang)*spd);
        } else {
          o.setVelocity(0,0); o.body.immovable=true;
        }
      }

      // moving onions: overlap handler
      if (this.onionOverlap) { this.onionOverlap.active=false; this.onionOverlap.destroy(); this.onionOverlap=null; }
      if (move){
        this.onionOverlap = this.physics.add.overlap(this.player, this.onions, (pl,o)=>{
          if(!o.active) return;
          o.destroy();
          this.score+=this.SC.onionPoints;
          this.checkLevelComplete();
        });
      }
    }

    // ----- Golden Onion: add symmetric pair each pickup -----
    spawnGoldenIfEligible(){
      if (!this.isGoldenLevel(this.level)) return;
      const key=this.textures.exists('gold_onion_img')?'gold_onion_img':'gold_onion_proc';
      const x=Phaser.Math.Between(140,GAME_W-40), y=Phaser.Math.Between(60,GAME_H-60);
      const g=this.physics.add.image(x,y,key).setDepth(3).setCollideWorldBounds(true).setBounce(1,1);
      const spd=Math.max(60,(this.GP?.onionSpeed??80)*0.9);
      const ang=Phaser.Math.FloatBetween(0,Math.PI*2);
      g.setVelocity(Math.cos(ang)*spd, Math.sin(ang)*spd);

      this.physics.add.overlap(this.player, g, () => {
        if (!g.active) return;
        g.destroy();

        const cap = this.GP.fireLinesMax ?? 8;
        let pairs = Math.floor((this.fireAngles.length - 1) / 2);
        if (this.fireAngles.length < cap) {
          pairs += 1;
          const newAngles = [0];
          for (let i = 1; i <= pairs; i++) {
            const rad = Phaser.Math.DEG_TO_RAD * (i * 15);
            newAngles.push(+rad, -rad);
          }
          if (newAngles.length > cap) newAngles.length = cap;
          this.fireAngles = newAngles;
        }

        this.score += (this.SC?.onionPoints || 10) * 3;
      }, null, this);
    }

    // ---------------- Mini-boss every 10 levels, with revives ----------------
    spawnMiniBoss(){
      this.boss.clear(true,true);
      if (!this.isBossLevel(this.level)) return;

      const key=this.textures.exists('mini_boss_img')?'mini_boss_img':'mini_boss_proc';
      const px=this.player.x, py=this.player.y;
      const minD=Math.max(300, this.GP.minEnemySpawnDist??160), minD2=minD*minD;

      let x,y,tries=0;
      do{
        x=Phaser.Math.Between(60,GAME_W-60);
        y=Phaser.Math.Between(60,GAME_H-60);
        tries++;
        if(tries>50){ x=(x<px)?60:GAME_W-60; y=(y<py)?60:GAME_H-60; break; }
      } while(((x-px)*(x-px)+(y-py)*(y-py))<minD2);

      const bo = this.boss.create(x,y,key).setDepth(3)
                    .setCollideWorldBounds(true).setBounce(0.8,0.8);

      const baseHP = 12;
      bo.setData('hp', baseHP);
      bo.setData('baseHp', baseHP);
      bo.setData('revivesLeft', Math.max(0, (this.GP.miniBossRevives|0)));
      bo.setData('speed', this.GP.enemySpeed * 0.9);
    }

    // ---------------- Level completion logic ----------------
    checkLevelComplete(){
      const onionsLeft  = this.onions.countActive(true);
      const enemiesLeft = this.enemies.countActive(true);
      const chasersLeft = this.chasers.countActive(true);
      const bossLeft    = this.boss.countActive(true);
      if (onionsLeft===0 && enemiesLeft===0 && chasersLeft===0 && bossLeft===0){
        this.level += 1;
        this.spawnEnemies();
        this.spawnChasers();
        this.spawnOnions();
        this.spawnGoldenIfEligible();
        this.spawnMiniBoss();
      }
    }

    // ---------------- Gameplay helpers ----------------
    collectClosestOnion(){
      if (this.GP && this.GP.onionMove) return; // moving onions handled by overlap
      const px=this.player.x, py=this.player.y; let target=null, d2=1e12;
      this.onions.getChildren().forEach(o=>{
        const dx=o.x-px, dy=o.y-py; const dist2=dx*dx+dy*dy;
        if(dist2<d2){ d2=dist2; target=o; }
      });
      if (target && d2<22*22){
        target.destroy(); this.score+=this.SC.onionPoints;
        this.checkLevelComplete();
      }
    }

    hitPlayer(){
      if (this.invulnUntil && this.time.now < this.invulnUntil) return;
      this.lives=Math.max(0,this.lives-1);
      this.invulnUntil=this.time.now+1000;
      this.cameras.main.flash(120,255,80,80);
      if(this.lives<=0) return this.gameOver();
      this.player.setPosition(80,GAME_H/2).setVelocity(0,0);
    }

    killEnemy(e){
      if(!e.active) return;
      e.destroy();
      this.enemiesDestroyed=(this.enemiesDestroyed||0)+1;
      this.score+=this.SC.enemyPoints;
      this.checkLevelComplete();
    }

    hitBoss(bo){
      if(!bo?.active) return;
      const hp = (bo.getData('hp')||1) - 1;
      bo.setData('hp', hp);
      bo.setTintFill(0xffffff);
      this.time.delayedCall(60, ()=> bo.clearTint());

      if (hp > 0) return;

      let rev = bo.getData('revivesLeft')|0;
      if (rev > 0){
        rev -= 1;
        bo.setData('revivesLeft', rev);
        const baseHp = bo.getData('baseHp')||12;
        bo.setData('hp', baseHp);
        const newSpeed = (bo.getData('speed')|| (this.GP.enemySpeed*0.9)) * 1.08;
        bo.setData('speed', newSpeed);
        this.cameras.main.flash(120,180,120,255);
        const ang = Phaser.Math.FloatBetween(0,Math.PI*2);
        bo.setVelocity(Math.cos(ang)*newSpeed, Math.sin(ang)*newSpeed);
        return;
      }

      bo.destroy();
      this.enemiesDestroyed=(this.enemiesDestroyed||0)+1;
      this.score += (this.SC?.enemyPoints || 25) * 12;
      this.checkLevelComplete();
    }

tryFire() {
  const now = this.time.now;
  if (now - this.lastFire < this.GP.fireCooldownMs) return;
  this.lastFire = now;

  const angles = (this.fireAngles && this.fireAngles.length) ? this.fireAngles : [0];
  const mid = (angles.length - 1) / 2;

  const muzzle = 25;    // distance from center to nose for 50x50 ship
  const vOffset = 8;    // lateral spacing between lines

  // physics center for accurate spawn
  const cx = this.player.body ? this.player.body.center.x : this.player.x;
  const cy = this.player.body ? this.player.body.center.y : this.player.y;

  angles.forEach((ang, i) => {
    const finalAngle = this.player.rotation + ang;

    const dirX = Math.cos(finalAngle);
    const dirY = Math.sin(finalAngle);
    const perpX = Math.cos(finalAngle + Math.PI / 2);
    const perpY = Math.sin(finalAngle + Math.PI / 2);

    const side = (i - mid) * vOffset;

    const sx = cx + dirX * muzzle + perpX * side;
    const sy = cy + dirY * muzzle + perpY * side;

    const b = this.bullets.get(sx, sy, 'bullet');
    if (!b) return;
    b.setActive(true).setVisible(true);
    b.body.allowGravity = false;
    b.setVelocity(dirX * this.GP.bulletSpeed, dirY * this.GP.bulletSpeed);
    this.time.delayedCall(1800, () => b && b.destroy());
  });
}

    update(){
      const speed=220; let vx=0,vy=0;
      const L=this.cursors.left.isDown||this.keys.A.isDown,
            R=this.cursors.right.isDown||this.keys.D.isDown,
            U=this.cursors.up.isDown||this.keys.W.isDown,
            D=this.cursors.down.isDown||this.keys.S.isDown;
      if(L)vx-=speed; if(R)vx+=speed; if(U)vy-=speed; if(D)vy+=speed;
      if (window.__JOY_L__?.active){ vx=window.__JOY_L__.x*speed; vy=window.__JOY_L__.y*speed; }
      this.player.setVelocity(vx,vy);

      // Rotate ship toward movement (smooth)
      if (vx !== 0 || vy !== 0) {
        const target = Phaser.Math.Angle.Between(0, 0, vx, vy); // 0 rad = right
        this.player.rotation = Phaser.Math.Angle.RotateTo(this.player.rotation, target, 0.18);
      }

      // Chasers pursue player
      const chaseSpeed=this.GP.enemySpeed*1.15;
      this.chasers.getChildren().forEach(c=>{
        if(!c.active) return;
        const dx=this.player.x-c.x, dy=this.player.y-c.y, m=Math.hypot(dx,dy)||1;
        c.setVelocity((dx/m)*chaseSpeed, (dy/m)*chaseSpeed);
      });

      // Mini-boss pursues player
      this.boss.getChildren().forEach(bo=>{
        if(!bo.active) return;
        const dx=this.player.x-bo.x, dy=this.player.y-bo.y, m=Math.hypot(dx,dy)||1;
        const s=bo.getData('speed') || (this.GP.enemySpeed*0.9);
        bo.setVelocity((dx/m)*s, (dy/m)*s);
      });

      this.tryFire();
      this.collectClosestOnion();
      this.updateAlert();
    }

    updateAlert(){
      this.alertGfx.clear(); if(!this.GP.proximityAlertEnabled) return;
      let nearest=null, d2Min=1e12;
      const all=[...this.enemies.getChildren(), ...this.chasers.getChildren(), ...this.boss.getChildren()];
      all.forEach(e=>{
        if(!e.active) return;
        const dx=e.x-this.player.x, dy=e.y-this.player.y, d2=dx*dx+dy*dy;
        if(d2<d2Min){ d2Min=d2; nearest=e; }
      });
      const r=this.GP.proximityRadius;
      if(nearest && d2Min<r*r){
        this.alertGfx.lineStyle(2,0x50ffd6,.8).strokeCircle(this.player.x,this.player.y,r);
        this.alertGfx.lineStyle(2,0xff6b6b,.9).lineBetween(this.player.x,this.player.y,nearest.x,nearest.y);
      }
    }

    gameOver(){
      const payload={
        score:this.score, level:this.level, enemies_destroyed:this.enemiesDestroyed||0,
        user_address:(window.__UI__?.getUserAddress()||''), timestamp:new Date().toISOString()
      };
      fetch(SCORE_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)}).catch(()=>{});
      if (window.__UI__?.showGameOver) window.__UI__.showGameOver(payload); else window.__UI__?.openGameOver && window.__UI__.openGameOver();
      this.scene.start('menu');
    }
  }

  const config={
    type:Phaser.AUTO, parent:'game', width:GAME_W, height:GAME_H, backgroundColor:'#050914',
    physics:{default:'arcade', arcade:{gravity:{y:0}, debug:false}},
    scene:[Boot,Menu,Game],
    scale:{mode:Phaser.Scale.FIT, autoCenter:Phaser.Scale.CENTER_BOTH}
  };
  const game=new Phaser.Game(config);
  window.__PHASER_GAME__=game;
})();
