(function () {
  const $ = (s) => document.querySelector(s);

  // Header buttons & HUD refs
  const btnPlay = $('#btnPlay');
  const btnRestart = $('#btnRestart');
  const btnSettings = $('#btnSettings');
  const btnLeaderboard = $('#btnLeaderboard');
  const btnQuit = $('#btnQuit');
  const inputAddress = $('#userAddress');

  const sScore = $('#statScore');
  const sLevel = $('#statLevel');
  const sEnemies = $('#statEnemies');
  const sLives = $('#statLives');

  // Modals
  const mSettings = $('#settingsModal');
  const sApply = $('#s_apply');
  const sClose = $('#s_close');

  const mLeader = $('#leaderboardModal');
  const lbClose = $('#lb_close');
  const lbRefresh = $('#lb_refresh');
  const lbTableBody = $('#leaderboardTable tbody');

  const mGameOver = $('#gameOverModal');
  const goPlayAgain = $('#go_playAgain');
  const goQuit = $('#go_quit');

  // Admin login modal
  const loginModal = $('#loginModal');
  const loginUser = $('#login_user');
  const loginPass = $('#login_pass');
  const loginOk = $('#login_ok');
  const loginClose = $('#login_close');

  // Settings inputs
  const iLives = $('#s_lives');
  const iEnemyCount = $('#s_enemyCount');
  const iEnemySpeed = $('#s_enemySpeed');
  const iGrowth = $('#s_enemyGrowth');
  const iOnions = $('#s_onions');
  const iOnionMove = $('#s_onionMove');
  const iOnionSpeed = $('#s_onionSpeed');
  const iProx = $('#s_prox');
  const iRadius = $('#s_radius');
  const iBSpeed = $('#s_bspeed');
  const iCool = $('#s_cool');
  const iBWidth = $('#s_bwidth');
  const iBHeight = $('#s_bheight');
  const iMinSpawn = $('#s_minSpawn');
  const iBossRevives = $('#s_bossRevives'); // NEW

  // Asset upload fields
  const fBG = $('#s_bg_file');
  const fPL = $('#s_player_file');
  const fEN = $('#s_enemy_file');
  const fON = $('#s_onion_file');
  const fGO = $('#s_gold_file');
  const fDT = $('#s_tomato_file');
  // (Optional) mini-boss upload: add an input with id="s_boss_file" in HTML if desired
  const fMB = $('#s_boss_file');

  // Admin state
  window.__IS_ADMIN__ = sessionStorage.getItem('is_admin') === '1';

  // Public UI API for the game scene
  window.__UI__ = {
    setHUD(d) {
      sScore.textContent = d.score ?? 0;
      sLevel.textContent = d.level ?? 1;
      sEnemies.textContent = d.enemies ?? 0;
      sLives.textContent = d.lives ?? 0;
    },
    getUserAddress() {
      return inputAddress.value || '';
    },
    openGameOver() {
      mGameOver?.classList.remove('hidden');
    },
    closeGameOver() {
      mGameOver?.classList.add('hidden');
    },
    showGameOver(data) {
      try {
        document.getElementById('go_score').textContent = data.score ?? 0;
        document.getElementById('go_level').textContent = data.level ?? 1;
        document.getElementById('go_enemies').textContent = data.enemies_destroyed ?? 0;
        document.getElementById('go_user').textContent = data.user_address || '';
        document.getElementById('go_time').textContent = new Date(data.timestamp || Date.now()).toLocaleString();
      } catch (e) {}
      this.openGameOver();
    }
  };

  // ---------------- Helpers ----------------
  function open(el) { el?.classList.remove('hidden'); }
  function close(el) { el?.classList.add('hidden'); }

  function ensureAddress() {
    const addr = window.__UI__?.getUserAddress?.() || '';
    if (!addr.trim()) {
      alert('Please enter your address before playing.');
      return false;
    }
    return true;
  }

  function startGame() {
    const g = window.__PHASER_GAME__;
    if (!g) return;
    g.scene.stop('menu');
    g.scene.stop('game');
    g.scene.start('game', { level: 1 });
  }

  function restartGame() {
    const g = window.__PHASER_GAME__;
    if (!g) return;
    g.scene.stop('game');
    g.scene.start('game', { level: 1 });
  }

  function quitToMenu() {
    const g = window.__PHASER_GAME__;
    if (!g) return;
    g.scene.stop('game');
    g.scene.start('menu');
    window.__UI__.setHUD({ score: 0, level: 1, enemies: 0, lives: 0 });
  }

  // ---------------- Settings load/apply ----------------
  function loadSettings() {
    const gs = window.GAME_SETTINGS?.gameplay || {};
    iLives.value = gs.startingLives ?? 3;
    iEnemyCount.value = gs.enemyCount ?? 10;
    iEnemySpeed.value = gs.enemySpeed ?? 120;
    iGrowth.value = gs.enemySpeedGrowth ?? 1.08;
    iOnions.value = gs.onionsPerLevel ?? 8;
    iOnionMove.checked = !!gs.onionMove;
    iOnionSpeed.value = gs.onionSpeed ?? 80;
    iProx.checked = !!gs.proximityAlertEnabled;
    iRadius.value = gs.proximityRadius ?? 140;
    iBSpeed.value = gs.bulletSpeed ?? 520;
    iCool.value = gs.fireCooldownMs ?? 180;
    iBWidth.value = gs.bulletWidth ?? 4;
    iBHeight.value = gs.bulletHeight ?? 4;
    iMinSpawn.value = gs.minEnemySpawnDist ?? 160;
    if (iBossRevives) iBossRevives.value = gs.miniBossRevives ?? 10; // NEW
  }

  function applySettings() {
    window.GAME_SETTINGS = window.GAME_SETTINGS || {};
    const prev = window.GAME_SETTINGS.gameplay || {};
    window.GAME_SETTINGS.gameplay = Object.assign({}, prev, {
      startingLives: +iLives.value,
      enemyCount: +iEnemyCount.value,
      enemySpeed: +iEnemySpeed.value,
      enemySpeedGrowth: +iGrowth.value,
      onionsPerLevel: +iOnions.value,
      onionMove: !!iOnionMove.checked,
      onionSpeed: +iOnionSpeed.value,
      proximityAlertEnabled: !!iProx.checked,
      proximityRadius: +iRadius.value,
      bulletSpeed: +iBSpeed.value,
      fireCooldownMs: +iCool.value,
      bulletWidth: +iBWidth.value,
      bulletHeight: +iBHeight.value,
      minEnemySpawnDist: +iMinSpawn.value,
      miniBossRevives: iBossRevives ? +iBossRevives.value : (prev.miniBossRevives ?? 10) // NEW
    });
  }

  // ---------------- Asset uploads ----------------
  async function uploadAsset(slot, file) {
    if (!file) return null;
    const reader = new FileReader();
    const data = await new Promise((res, rej) => {
      reader.onerror = rej;
      reader.onload = () => res(reader.result);
      reader.readAsDataURL(file);
    });
    const payload = {
      slot,
      filename: file.name.replace(/[^a-zA-Z0-9._-]/g, '_'),
      dataURL: data
    };
    const resp = await fetch('/api/upload_base64', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const out = await resp.json();
    if (!out.ok) throw new Error(out.error || 'Upload failed');

    window.GAME_SETTINGS = window.GAME_SETTINGS || {};
    window.GAME_SETTINGS.assets = Object.assign({}, window.GAME_SETTINGS.assets || {}, {
      [slot]: out.path
    });
    return out.path;
  }

  // Bind upload inputs (if present)
  fBG?.addEventListener('change', async (e) => {
    if (e.target.files[0]) {
      try { await uploadAsset('background', e.target.files[0]); alert('Background updated. Click Apply then Restart.'); }
      catch (err) { alert(String(err)); }
    }
  });
  fPL?.addEventListener('change', async (e) => {
    if (e.target.files[0]) {
      try { await uploadAsset('player', e.target.files[0]); alert('Player sprite updated. Click Apply then Restart.'); }
      catch (err) { alert(String(err)); }
    }
  });
  fEN?.addEventListener('change', async (e) => {
    if (e.target.files[0]) {
      try { await uploadAsset('enemy', e.target.files[0]); alert('Enemy sprite updated. Click Apply then Restart.'); }
      catch (err) { alert(String(err)); }
    }
  });
  fON?.addEventListener('change', async (e) => {
    if (e.target.files[0]) {
      try { await uploadAsset('onion', e.target.files[0]); alert('Onion image updated. Click Apply then Restart.'); }
      catch (err) { alert(String(err)); }
    }
  });
  fGO?.addEventListener('change', async (e) => {
    if (e.target.files[0]) {
      try { await uploadAsset('goldOnion', e.target.files[0]); alert('Golden onion image updated. Click Apply then Restart.'); }
      catch (err) { alert(String(err)); }
    }
  });
  fDT?.addEventListener('change', async (e) => {
    if (e.target.files[0]) {
      try { await uploadAsset('darkTomato', e.target.files[0]); alert('Dark tomato image updated. Click Apply then Restart.'); }
      catch (err) { alert(String(err)); }
    }
  });
  fMB?.addEventListener('change', async (e) => {
    if (e.target.files[0]) {
      try { await uploadAsset('miniBoss', e.target.files[0]); alert('Mini-boss image updated. Click Apply then Restart.'); }
      catch (err) { alert(String(err)); }
    }
  });

  // ---------------- Leaderboard ----------------
  async function refreshLeaderboard() {
    try {
      let res = await fetch('/api/leaderboard');
      let data = await res.json();
      if (!Array.isArray(data)) {
        res = await fetch('leaderboard.json?_=' + Date.now());
        data = await res.json();
      }
      lbTableBody.innerHTML = '';
      (data || []).slice().reverse().forEach(row => {
        const tr = document.createElement('tr');
        const td = (t) => { const d = document.createElement('td'); d.textContent = t; return d; };
        tr.appendChild(td(row.score));
        tr.appendChild(td(row.level));
        tr.appendChild(td(row.enemies_destroyed));
        tr.appendChild(td(row.user_address || ''));
        tr.appendChild(td(new Date(row.timestamp).toLocaleString()));
        lbTableBody.appendChild(tr);
      });
    } catch (e) {
      lbTableBody.innerHTML = "<tr><td colspan='5'>No leaderboard yet.</td></tr>";
    }
  }

  // ---------------- Admin login ----------------
  function openLogin() { open(loginModal); }
  function closeLogin() { close(loginModal); }
  loginClose?.addEventListener('click', closeLogin);
  loginModal?.addEventListener('click', (e) => { if (e.target === loginModal) closeLogin(); });
  loginOk?.addEventListener('click', () => {
    const u = (loginUser?.value || '').trim();
    const p = (loginPass?.value || '').trim();
    if (u === 'admin' && p === 'nothing') {
      window.__IS_ADMIN__ = true;
      sessionStorage.setItem('is_admin', '1');
      closeLogin();
      if (window.__DEFER_OPEN_SETTINGS__) {
        delete window.__DEFER_OPEN_SETTINGS__;
        loadSettings();
        open(mSettings);
      }
    } else {
      alert('Invalid credentials');
    }
  });

  // ---------------- Buttons ----------------
  btnSettings?.addEventListener('click', () => {
    if (!window.__IS_ADMIN__) {
      window.__DEFER_OPEN_SETTINGS__ = true;
      openLogin();
      return;
    }
    loadSettings();
    open(mSettings);
  });

  sClose?.addEventListener('click', () => close(mSettings));
  mSettings?.addEventListener('click', (e) => { if (e.target === mSettings) close(mSettings); });

  sApply?.addEventListener('click', () => {
    applySettings();
    close(mSettings);
    if (window.__PHASER_GAME__?.scene.isActive('game')) restartGame();
  });

  btnLeaderboard?.addEventListener('click', async () => { await refreshLeaderboard(); open(mLeader); });
  lbClose?.addEventListener('click', () => close(mLeader));
  lbRefresh?.addEventListener('click', refreshLeaderboard);
  mLeader?.addEventListener('click', (e) => { if (e.target === mLeader) close(mLeader); });

  goPlayAgain?.addEventListener('click', () => { window.__UI__.closeGameOver(); startGame(); });
  goQuit?.addEventListener('click', () => { window.__UI__.closeGameOver(); quitToMenu(); });

  btnPlay?.addEventListener('click', () => { if (ensureAddress()) startGame(); });
  btnRestart?.addEventListener('click', () => { if (ensureAddress()) restartGame(); });
  btnQuit?.addEventListener('click', () => quitToMenu());

  // ---------------- Virtual Joystick (desktop & mobile) ----------------
  (function () {
    const LJ = document.getElementById('vj-left');
    const RJ = document.getElementById('vj-right');
    const LJStick = LJ?.querySelector('.vj-stick');
    const RJStick = RJ?.querySelector('.vj-stick');
    const RADIUS = 60;

    function handle(el, stick, side) {
      let activeId = null;
      function pos(t) {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
        const dx = t.clientX - cx, dy = t.clientY - cy;
        const mag = Math.hypot(dx, dy);
        const clamped = Math.min(mag, RADIUS);
        const nx = mag ? dx / mag : 0, ny = mag ? dy / mag : 0;
        if (stick) stick.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
        return { nx, ny, mag: clamped / RADIUS };
      }
      function start(e) {
        const t = (e.changedTouches ? e.changedTouches[0] : e);
        if (activeId !== null) return;
        activeId = (t.identifier || 1);
        const v = pos(t);
        if (side === 'L') window.__JOY_L__ = { x: v.nx, y: v.ny, m: v.mag, active: true };
        if (side === 'R') window.__JOY_R__ = { x: v.nx, y: v.ny, m: v.mag, active: true };
      }
      function move(e) {
        if (activeId === null) return;
        let t = null;
        if (e.changedTouches) {
          for (const tt of e.changedTouches) { if (tt.identifier === activeId) t = tt; }
        } else { if (activeId === 1) t = e; }
        if (!t) return;
        const v = pos(t);
        if (side === 'L') window.__JOY_L__ = { x: v.nx, y: v.ny, m: v.mag, active: true };
        if (side === 'R') window.__JOY_R__ = { x: v.nx, y: v.ny, m: v.mag, active: true };
      }
      function end() {
        activeId = null;
        if (stick) stick.style.transform = 'translate(0,0)';
        if (side === 'L') window.__JOY_L__ = { x: 0, y: 0, m: 0, active: false };
        if (side === 'R') window.__JOY_R__ = { x: 0, y: 0, m: 0, active: false };
      }
      el?.addEventListener('touchstart', (e) => start(e), { passive: true });
      el?.addEventListener('touchmove', (e) => move(e), { passive: true });
      el?.addEventListener('touchend', () => end(), { passive: true });
      el?.addEventListener('mousedown', (e) => start(e));
      el?.addEventListener('mousemove', (e) => move(e));
      el?.addEventListener('mouseup', () => end());
      el?.addEventListener('mouseleave', () => end());
    }
    if (LJ && RJ) { handle(LJ, LJStick, 'L'); handle(RJ, RJStick, 'R'); }
  })();
})();
