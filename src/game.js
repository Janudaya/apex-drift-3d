(() => {
  'use strict';
  const {
    Mat4,
    hexToRgb,
    MeshBuilder,
    WebGLRenderer,
    TRACKS,
    getTrackById,
    projectOntoTrack,
    buildTrackMeshes,
    CAR_MODELS,
    POLICE_MODEL,
    TRAFFIC_MODELS,
    AI_PALETTES,
    buildCarMesh,
    Car3D,
    resolveCarCollisions,
    SoundEngine,
    PAINT_COLORS,
    NEON_COLORS,
    SPOILER_STYLES,
    UPGRADE_TIERS,
    loadProfile,
    saveProfile,
    getCarTuning,
  } = window.ApexDrift;

  const TOTAL_LAPS = 3;
  const MAX_SKIDS = 500;

  const canvas = document.getElementById('game-canvas');
  const fxCanvas = document.getElementById('fx-canvas');
  const fxCtx = fxCanvas.getContext('2d');
  const minimapCanvas = document.getElementById('minimap-canvas');
  const minimapCtx = minimapCanvas.getContext('2d');
  const garagePreviewCanvas = document.getElementById('garage-preview-canvas');

  const renderer = new WebGLRenderer(canvas);
  const gl = renderer.gl;
  const garageRenderer = new WebGLRenderer(garagePreviewCanvas);
  const garageGl = garageRenderer.gl;
  const sound = new SoundEngine();
  let profile = loadProfile();
  let garageStageMesh = null;
  let garageCarMeshKey = '';
  let garageCarMesh = null;

  function ensureGarageStage() {
    if (!garageGl || garageStageMesh) return;
    const ped = new MeshBuilder();
    const ring = new MeshBuilder();
    const segs = 32;
    const rad = 3.4;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const x0 = Math.cos(a0) * rad, z0 = Math.sin(a0) * rad;
      const x1 = Math.cos(a1) * rad, z1 = Math.sin(a1) * rad;
      ped.addTri([0, 0, 0], [x0, 0, z0], [x1, 0, z1], [0.1, 0.14, 0.2], 1, [0, 1, 0]);
      ring.addQuad([x0 * 0.96, 0.02, z0 * 0.96], [x0, 0.02, z0], [x1, 0.02, z1], [x1 * 0.96, 0.02, z1 * 0.96], [0, 0.9, 1], 0.9, [0, 1, 0]);
    }
    garageStageMesh = { ped: ped.build(garageGl), ring: ring.build(garageGl) };
  }

  function render3DGarageShowroom(timeSec) {
    if (!garageGl) return;
    ensureGarageStage();
    const carModel = CAR_MODELS.find((m) => m.id === garageCarId) || CAR_MODELS[0];
    const tuning = getCarTuning(profile, garageCarId);
    const key = `${garageCarId}_${carModel.shape}_${tuning.paintColor}_${tuning.stripeColor}_${tuning.spoilerId}`;
    if (key !== garageCarMeshKey) {
      garageCarMeshKey = key;
      garageCarMesh = buildCarMesh(garageGl, {
        color: tuning.paintColor,
        stripe: tuning.stripeColor,
        role: 'racer',
        shape: carModel.shape,
        spoilerId: tuning.spoilerId,
      });
    }

    const yaw = timeSec * 0.72;
    garageRenderer.beginFrame([0, 2.25, -5.6], [0, 0.65, 0], [0, 1, 0], 45, [0.05, 0.08, 0.13], 0.015, {
      headPos: [2.5, 3.2, -3.5],
      headDir: [-0.4, -0.5, 0.7],
    });
    Mat4.fromTRS(carModelMat, 0, 0, 0, 0, yaw, 0);
    garageRenderer.drawMesh(garageStageMesh.ped, garageRenderer.identity, 0.0, 0.75, null);
    garageRenderer.drawMesh(garageStageMesh.ring, garageRenderer.identity, 1.0, 0.0, null);
    garageRenderer.drawMesh(garageCarMesh.solid, carModelMat, 0.0, 0.95, null);
    if (garageCarMesh.glass) garageRenderer.drawMesh(garageCarMesh.glass, carModelMat, 0.0, 1.4, null);
    garageRenderer.drawMesh(garageCarMesh.glow, carModelMat, 1.0, 0.0, null);

    if (tuning.neonColor) {
      const nb = new MeshBuilder();
      const rgb = hexToRgb(tuning.neonColor);
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const rx = -Math.cos(yaw), rz = Math.sin(yaw);
      const hl = 2.6, hw = 1.65, uy = 0.04;
      nb.addQuad(
        [-fx * hl - rx * hw, uy, -fz * hl - rz * hw],
        [-fx * hl + rx * hw, uy, -fz * hl + rz * hw],
        [fx * hl + rx * hw, uy, fz * hl + rz * hw],
        [fx * hl - rx * hw, uy, fz * hl - rz * hw],
        rgb, 0.65, [0, 1, 0]
      );
      garageRenderer.drawDynamicBuilder(nb, 1.0, false, garageRenderer.textures.softCircle);
    }
  }

  // DOM references
  const hudTopLeft = document.getElementById('hud-top-left');
  const hudTopRight = document.getElementById('hud-top-right');
  const hudBottomLeft = document.getElementById('hud-bottom-left');
  const hudBottomRight = document.getElementById('hud-bottom-right');
  const pursuitHud = document.getElementById('pursuit-hud');
  const touchControls = document.getElementById('touch-controls');

  const hudPosLabel = document.getElementById('hud-pos-label');
  const hudPos = document.getElementById('hud-pos');
  const hudLapLabel = document.getElementById('hud-lap-label');
  const hudLap = document.getElementById('hud-lap');
  const hudTime = document.getElementById('hud-time');
  const hudBestLabel = document.getElementById('hud-best-label');
  const hudBest = document.getElementById('hud-best');
  const hudCashPill = document.getElementById('hud-cash-pill');
  const hudDriftTotal = document.getElementById('hud-drift-total');
  const hudGear = document.getElementById('hud-gear');
  const hudSpeed = document.getElementById('hud-speed');
  const rpmFill = document.getElementById('rpm-fill');
  const nitroFill = document.getElementById('nitro-fill');
  const speedbreakerFill = document.getElementById('speedbreaker-fill');

  const pursuitHeatEl = document.getElementById('pursuit-heat');
  const pursuitStatusEl = document.getElementById('pursuit-status-text');
  const pursuitBountyEl = document.getElementById('pursuit-bounty');
  const pursuitBarFill = document.getElementById('pursuit-bar-fill');

  const centerBanner = document.getElementById('center-banner');
  const radioBanner = document.getElementById('radio-banner');
  const radioText = document.getElementById('radio-text');
  const wrongWayBanner = document.getElementById('wrong-way-banner');
  const eventFeed = document.getElementById('event-feed');
  const driftPopup = document.getElementById('drift-popup');
  const driftPointsEl = document.getElementById('drift-points');
  const driftMultEl = document.getElementById('drift-mult');

  const menuOverlay = document.getElementById('menu-overlay');
  const garageOverlay = document.getElementById('garage-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const resultsOverlay = document.getElementById('results-overlay');

  const menuCashEl = document.getElementById('menu-cash');
  const garageCashEl = document.getElementById('garage-cash');

  const resultsTag = document.getElementById('results-tag');
  const resultsTitle = document.getElementById('results-title');
  const resultsCashBanner = document.getElementById('results-cash-banner');
  const resultsTable = document.getElementById('results-table');
  const resultsStats = document.getElementById('results-stats');

  const btnCam = document.getElementById('btn-cam');
  const btnMute = document.getElementById('btn-mute');
  const btnPause = document.getElementById('btn-pause');

  // Game state
  let selectedMode = 'race';
  let selectedTrackId = TRACKS[0].id;
  let selectedCarId = CAR_MODELS[0].id;
  let garageCarId = CAR_MODELS[0].id;

  let state = 'menu';
  let currentTrack = TRACKS[0];
  let cars = [];
  let playerCar = null;
  let skids = [];
  let particles = [];

  let countdownTimer = 0;
  let lastCountdownInt = 4;
  let raceTime = 0;
  let lapStartTime = 0;
  let bestLapThisRun = Infinity;
  let bannerTimer = 0;

  let sessionCash = 0;
  let bounty = 0;
  let heatLevel = 1;
  let bustedMeter = 0;
  let evadeMeter = 0;
  let nearMissCount = 0;
  let takedownCount = 0;
  let roadblockTimer = 14;
  let copSpawnTimer = 6;
  let raceCopSpawned = false;

  // Suspense & Surprise Events state
  let mysteryCrates = [];
  let spikeStrips = [];
  let bossSpawned = false;
  let bossCar = null;
  let radioTimer = 0;
  let spikeSpawnTimer = 11;
  let lightningTimer = 14;
  let lightningFlash = 0;

  // 6-speed Sequential Gearbox state
  const GEAR_BOUNDS = [0, 0.19, 0.36, 0.54, 0.72, 0.89, 1.4];
  let currentGear = 1;
  let gearLabel = '1';
  let currentRpm = 0.22;
  let shiftCooldown = 0;

  // 3D Camera state (low Need for Speed chase perspective)
  const CAM_PRESETS = [
    { name: 'Chase', dist: 7.4, height: 2.55, lookAhead: 12.5 },
    { name: 'Far', dist: 11.2, height: 4.0, lookAhead: 14.0 },
    { name: 'Hood', dist: -0.35, height: 1.48, lookAhead: 20.0 },
  ];
  let camPresetIdx = 0;
  const cam = {
    eye: [0, 5, -10],
    target: [0, 1, 10],
    fov: 64,
    shake: 0,
  };

  const keys = new Set();
  const touchState = { left: false, right: false, gas: false, brake: false, drift: false, nitro: false, slomo: false };
  const meshCache = new Map();
  const carModelMat = Mat4.create();

  function getCachedCarMesh(key, opts) {
    if (!gl) return null;
    if (!meshCache.has(key)) {
      meshCache.set(key, buildCarMesh(gl, opts));
    }
    return meshCache.get(key);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return '00:00.00';
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const ms = Math.floor((sec * 100) % 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
  }

  function formatMoney(n) {
    return `$${Math.round(n).toLocaleString()}`;
  }

  function getStoredBestLap(trackId) {
    const val = localStorage.getItem(`apex_drift_3d_best_${trackId}`);
    return val ? parseFloat(val) : null;
  }

  function saveBestLap(trackId, sec) {
    const existing = getStoredBestLap(trackId);
    if (!existing || sec < existing) {
      localStorage.setItem(`apex_drift_3d_best_${trackId}`, sec.toFixed(3));
      return true;
    }
    return false;
  }

  function ordinal(n) {
    return ['1st', '2nd', '3rd', '4th'][n - 1] || `${n}th`;
  }

  function pushToast(text, kind = '') {
    const el = document.createElement('div');
    el.className = `event-toast ${kind}`;
    el.textContent = text;
    eventFeed.appendChild(el);
    while (eventFeed.children.length > 4) {
      eventFeed.removeChild(eventFeed.firstChild);
    }
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2400);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    fxCanvas.width = Math.floor(window.innerWidth * dpr);
    fxCanvas.height = Math.floor(window.innerHeight * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function refreshCashDisplays() {
    const formatted = formatMoney(profile.cash);
    menuCashEl.textContent = formatted;
    garageCashEl.textContent = formatted;
    hudCashPill.textContent = formatMoney(profile.cash + sessionCash);
  }

  // Menu UI
  function renderMenuOptions() {
    refreshCashDisplays();

    const trackGrid = document.getElementById('track-selector');
    trackGrid.innerHTML = '';
    for (const t of TRACKS) {
      const best = getStoredBestLap(t.id);
      const btn = document.createElement('button');
      btn.className = `select-card ${t.id === selectedTrackId ? 'active' : ''}`;
      btn.innerHTML = `
        <div class="card-title">
          <span>${t.name}</span>
          <span class="color-dot" style="background:${t.palette.curbA}"></span>
        </div>
        <div class="card-sub">${t.subtitle}</div>
        <div class="stat-bars">
          <div class="stat-bar-row"><span>Level</span><strong style="color:#fff">${t.difficulty}</strong></div>
          <div class="stat-bar-row"><span>Best</span><strong style="color:#00e5ff">${best ? formatTime(best) : '--:--.--'}</strong></div>
        </div>
      `;
      btn.onclick = () => {
        selectedTrackId = t.id;
        currentTrack = t;
        renderMenuOptions();
        setupAttractMode();
      };
      trackGrid.appendChild(btn);
    }

    const carGrid = document.getElementById('car-selector');
    carGrid.innerHTML = '';
    if (!profile.unlockedCars.includes(selectedCarId)) {
      selectedCarId = profile.unlockedCars[0] || CAR_MODELS[0].id;
    }
    for (const c of CAR_MODELS) {
      const unlocked = profile.unlockedCars.includes(c.id);
      const tuning = getCarTuning(profile, c.id);
      const spdPct = Math.min(100, Math.round(c.stats.speed * tuning.speedMult));
      const accPct = Math.min(100, Math.round(c.stats.accel * tuning.accelMult));
      const drfPct = Math.min(100, Math.round(c.stats.drift * tuning.handlingMult));
      const btn = document.createElement('button');
      btn.className = `select-card ${c.id === selectedCarId ? 'active' : ''} ${!unlocked ? 'locked' : ''}`;
      btn.innerHTML = `
        <div class="card-title">
          <span>${c.name}</span>
          ${unlocked
            ? `<span class="color-dot" style="background:${tuning.paintColor}"></span>`
            : `<span class="lock-badge">🔒 ${formatMoney(c.cost)}</span>`}
        </div>
        <div class="card-sub">${c.subtitle}</div>
        <div class="stat-bars">
          <div class="stat-bar-row"><span>SPD</span><div class="bar-bg"><div class="bar-fill" style="width:${spdPct}%"></div></div></div>
          <div class="stat-bar-row"><span>ACC</span><div class="bar-bg"><div class="bar-fill" style="width:${accPct}%"></div></div></div>
          <div class="stat-bar-row"><span>DRF</span><div class="bar-bg"><div class="bar-fill" style="width:${drfPct}%"></div></div></div>
        </div>
      `;
      btn.onclick = () => {
        if (unlocked) {
          selectedCarId = c.id;
          renderMenuOptions();
        } else {
          garageCarId = c.id;
          menuOverlay.classList.add('hidden');
          garageOverlay.classList.remove('hidden');
          renderGarage();
        }
      };
      carGrid.appendChild(btn);
    }
  }

  // Garage UI
  function renderGarage() {
    refreshCashDisplays();
    const carModel = CAR_MODELS.find((m) => m.id === garageCarId) || CAR_MODELS[0];
    const unlocked = profile.unlockedCars.includes(garageCarId);
    const tuning = getCarTuning(profile, garageCarId);
    const cfg = tuning.cfg;

    const tabsEl = document.getElementById('garage-car-tabs');
    tabsEl.innerHTML = '';
    for (const m of CAR_MODELS) {
      const mUnlocked = profile.unlockedCars.includes(m.id);
      const b = document.createElement('button');
      b.className = `pill-btn ${m.id === garageCarId ? 'active' : ''}`;
      b.textContent = mUnlocked ? m.shortName : `🔒 ${m.shortName}`;
      b.onclick = () => {
        garageCarId = m.id;
        if (mUnlocked) selectedCarId = m.id;
        renderGarage();
      };
      tabsEl.appendChild(b);
    }

    const statsEl = document.getElementById('garage-car-stats');
    const topKmh = Math.round(carModel.maxSpeed * tuning.speedMult * 3.6);
    statsEl.innerHTML = `
      <div><strong>${carModel.name}</strong> • Top Speed: <strong style="color:#00e5ff">${topKmh} KM/H</strong></div>
      <div>${unlocked ? `Engine Lv ${cfg.engine}/3 • Turbo Lv ${cfg.turbo}/3 • Tires Lv ${cfg.tires}/3` : `Locked — Unlock for ${formatMoney(carModel.cost)}`}</div>
    `;

    const upgEl = document.getElementById('garage-upgrades');
    upgEl.innerHTML = '';
    if (!unlocked) {
      const panel = document.createElement('div');
      panel.className = 'unlock-panel';
      panel.innerHTML = `
        <strong style="font-size:16px">Unlock ${carModel.name}</strong>
        <span style="font-size:12px;color:#93a1b8">${carModel.subtitle}</span>
      `;
      const unlockBtn = document.createElement('button');
      unlockBtn.className = 'primary-btn';
      unlockBtn.textContent = `BUY RIDE FOR ${formatMoney(carModel.cost)}`;
      unlockBtn.disabled = profile.cash < carModel.cost;
      if (profile.cash < carModel.cost) {
        unlockBtn.style.opacity = '0.5';
        unlockBtn.style.cursor = 'not-allowed';
      }
      unlockBtn.onclick = () => {
        if (profile.cash >= carModel.cost) {
          sound.init();
          profile.cash -= carModel.cost;
          profile.unlockedCars.push(carModel.id);
          selectedCarId = carModel.id;
          saveProfile(profile);
          sound.playCash();
          renderGarage();
        }
      };
      panel.appendChild(unlockBtn);
      upgEl.appendChild(panel);
    } else {
      for (const [key, meta] of Object.entries(UPGRADE_TIERS)) {
        const lv = cfg[key] || 0;
        const maxed = lv >= 3;
        const cost = maxed ? 0 : meta.costs[lv + 1];
        const row = document.createElement('div');
        row.className = 'upgrade-row';
        row.innerHTML = `
          <div class="upgrade-info">
            <strong>${meta.label} (Lv ${lv}/3)</strong>
            <span>${meta.desc}</span>
          </div>
        `;
        const btn = document.createElement('button');
        btn.className = 'upgrade-btn';
        btn.textContent = maxed ? 'MAXED' : `UPGRADE ${formatMoney(cost)}`;
        btn.disabled = maxed || profile.cash < cost;
        btn.onclick = () => {
          if (!maxed && profile.cash >= cost) {
            sound.init();
            profile.cash -= cost;
            cfg[key] = lv + 1;
            saveProfile(profile);
            sound.playCash();
            renderGarage();
          }
        };
        row.appendChild(btn);
        upgEl.appendChild(row);
      }
    }

    const paintEl = document.getElementById('garage-paints');
    paintEl.innerHTML = '';
    for (const p of PAINT_COLORS) {
      const owned = profile.unlockedPaints.includes(p.id);
      const active = cfg.paint === p.id;
      const btn = document.createElement('button');
      btn.className = `swatch-btn ${active ? 'active' : ''}`;
      btn.innerHTML = `<span class="color-dot" style="background:${p.color}"></span><span>${p.name}${owned ? '' : ` (${formatMoney(p.cost)})`}</span>`;
      btn.onclick = () => {
        sound.init();
        if (owned) {
          cfg.paint = p.id;
          saveProfile(profile);
          renderGarage();
        } else if (profile.cash >= p.cost) {
          profile.cash -= p.cost;
          profile.unlockedPaints.push(p.id);
          cfg.paint = p.id;
          saveProfile(profile);
          sound.playCash();
          renderGarage();
        }
      };
      paintEl.appendChild(btn);
    }

    const neonEl = document.getElementById('garage-neons');
    neonEl.innerHTML = '';
    for (const n of NEON_COLORS) {
      const owned = profile.unlockedNeons.includes(n.id);
      const active = cfg.neon === n.id;
      const btn = document.createElement('button');
      btn.className = `swatch-btn ${active ? 'active' : ''}`;
      btn.innerHTML = `<span class="color-dot" style="background:${n.color || '#334155'}"></span><span>${n.name}${owned ? '' : ` (${formatMoney(n.cost)})`}</span>`;
      btn.onclick = () => {
        sound.init();
        if (owned) {
          cfg.neon = n.id;
          saveProfile(profile);
          renderGarage();
        } else if (profile.cash >= n.cost) {
          profile.cash -= n.cost;
          profile.unlockedNeons.push(n.id);
          cfg.neon = n.id;
          saveProfile(profile);
          sound.playCash();
          renderGarage();
        }
      };
      neonEl.appendChild(btn);
    }

    const spEl = document.getElementById('garage-spoilers');
    spEl.innerHTML = '';
    for (const s of SPOILER_STYLES) {
      const owned = profile.unlockedSpoilers.includes(s.id);
      const active = cfg.spoiler === s.id;
      const btn = document.createElement('button');
      btn.className = `pill-btn ${active ? 'active' : ''}`;
      btn.textContent = `${s.name}${owned ? '' : ` (${formatMoney(s.cost)})`}`;
      btn.onclick = () => {
        sound.init();
        if (owned) {
          cfg.spoiler = s.id;
          saveProfile(profile);
          renderGarage();
        } else if (profile.cash >= s.cost) {
          profile.cash -= s.cost;
          profile.unlockedSpoilers.push(s.id);
          cfg.spoiler = s.id;
          saveProfile(profile);
          sound.playCash();
          renderGarage();
        }
      };
      spEl.appendChild(btn);
    }
  }

  document.querySelectorAll('#mode-selector .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedMode = btn.dataset.mode;
      document.querySelectorAll('#mode-selector .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.getElementById('btn-open-garage').onclick = () => {
    garageCarId = selectedCarId;
    menuOverlay.classList.add('hidden');
    garageOverlay.classList.remove('hidden');
    renderGarage();
  };

  document.getElementById('btn-close-garage').onclick = () => {
    garageOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    renderMenuOptions();
  };

  document.getElementById('btn-results-garage').onclick = () => {
    garageCarId = selectedCarId;
    resultsOverlay.classList.add('hidden');
    garageOverlay.classList.remove('hidden');
    renderGarage();
  };

  function setHudVisible(visible) {
    const method = visible ? 'remove' : 'add';
    hudTopLeft.classList[method]('hidden');
    hudTopRight.classList[method]('hidden');
    hudBottomLeft.classList[method]('hidden');
    hudBottomRight.classList[method]('hidden');
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (visible && isTouch) touchControls.classList.remove('hidden');
    else touchControls.classList.add('hidden');
  }

  function showBanner(text, duration = 1.4, color = '#ffffff') {
    centerBanner.textContent = text;
    centerBanner.style.color = color;
    centerBanner.classList.remove('hidden');
    bannerTimer = duration;
  }

  function showRadio(text, duration = 3.2) {
    radioText.textContent = text;
    radioBanner.classList.remove('hidden');
    radioTimer = duration;
    sound.playRadioChirp();
  }

  function spawnMysteryCrateAt(indexOffset) {
    const samples = currentTrack.samples;
    const len = samples.length;
    const idx = (playerCar.trackIndex + indexOffset + len) % len;
    const smp = samples[idx];
    const lane = (Math.random() - 0.5) * 0.65;
    const off = lane * currentTrack.roadWidth;
    return {
      x: smp.x + smp.rx * off,
      y: smp.y + 0.95,
      z: smp.z + smp.rz * off,
      index: idx,
    };
  }

  function spawnSpikeStripAhead() {
    const samples = currentTrack.samples;
    const len = samples.length;
    const idx = (playerCar.trackIndex + 34) % len;
    const smp = samples[idx];
    const side = Math.random() < 0.5 ? -1 : 1;
    const off = side * currentTrack.roadWidth * 0.24;
    spikeStrips.push({
      x: smp.x + smp.rx * off,
      y: smp.y + 0.09,
      z: smp.z + smp.rz * off,
      rx: smp.rx,
      rz: smp.rz,
      width: currentTrack.roadWidth * 0.42,
      triggered: false,
    });
    showRadio('DISPATCH: Spike strip deployed ahead — watch your lane!', 3.4);
  }

  function spawnBlacklistBoss() {
    if (bossSpawned) return;
    bossSpawned = true;
    const samples = currentTrack.samples;
    const len = samples.length;
    const idx = (playerCar.trackIndex - 14 + len) % len;
    const smp = samples[idx];
    const gallardoModel = CAR_MODELS.find((m) => m.id === 'gallardo') || CAR_MODELS[0];
    const boss = new Car3D({
      x: smp.x + smp.rx * 3.5,
      y: smp.y,
      z: smp.z + smp.rz * 3.5,
      yaw: smp.yaw,
      model: gallardoModel,
      isPlayer: false,
      role: selectedMode === 'pursuit' ? 'police' : 'racer',
      name: '🕶️ THE PHANTOM',
      colorOverride: '#141720',
      stripeOverride: '#ff2e4c',
      neonColor: '#ff2e4c',
      spoilerId: 'gt',
      aiSkill: 0.99,
      aiLaneOffset: 0.15,
    });
    boss.isBoss = true;
    boss.trackIndex = idx;
    boss.mesh = getCachedCarMesh('boss_phantom', {
      color: '#141720',
      stripe: '#ff2e4c',
      role: 'racer',
      shape: 'gallardo',
      spoilerId: 'gt',
    });
    bossCar = boss;
    cars.push(boss);
    sound.playBossAlert();
    showBanner('🕶️ THE PHANTOM', 1.9, '#ff2e4c');
    showRadio('BLACKLIST ALERT: Unidentified stealth supercar intercepting!', 3.8);
  }

  function spawnTrafficCars(track, count) {
    const samples = track.samples;
    const len = samples.length;
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(((i + 0.5) / count) * len) % len;
      if (idx < 22 || idx > len - 24) continue;
      const smp = samples[idx];
      const oncoming = i % 3 === 0;
      const laneSide = oncoming ? -0.27 : 0.27;
      const tm = TRAFFIC_MODELS[i % TRAFFIC_MODELS.length];
      const offset = laneSide * track.roadWidth;
      const car = new Car3D({
        x: smp.x + smp.rx * offset,
        y: smp.y,
        z: smp.z + smp.rz * offset,
        yaw: smp.yaw + (oncoming ? Math.PI : 0),
        model: tm,
        role: 'traffic',
        name: tm.name,
        aiLaneOffset: oncoming ? -0.9 : 0.9,
        trafficDir: oncoming ? -1 : 1,
      });
      car.trackIndex = idx;
      car.mesh = getCachedCarMesh(`traffic_${tm.name}`, {
        color: tm.color,
        stripe: tm.stripe,
        role: 'traffic',
        length: tm.length,
        width: tm.width,
        height: tm.height,
      });
      cars.push(car);
    }
  }

  function spawnPoliceCar(aheadOffset = -20, isRoadblock = false, lane = 0) {
    const samples = currentTrack.samples;
    const len = samples.length;
    const idx = (playerCar.trackIndex + aheadOffset + len) % len;
    const smp = samples[idx];
    const offset = lane * currentTrack.roadWidth * 0.24;
    const cop = new Car3D({
      x: smp.x + smp.rx * offset,
      y: smp.y,
      z: smp.z + smp.rz * offset,
      yaw: smp.yaw + (isRoadblock ? Math.PI * 0.5 : 0),
      model: POLICE_MODEL,
      role: 'police',
      name: 'PD Interceptor',
      aiSkill: 0.92 + heatLevel * 0.04,
      aiLaneOffset: lane,
      isRoadblock,
    });
    cop.trackIndex = idx;
    cop.mesh = getCachedCarMesh('police', {
      color: POLICE_MODEL.color,
      stripe: POLICE_MODEL.stripe,
      role: 'police',
    });
    cars.push(cop);
    return cop;
  }

  function spawnCarsForRace(attractOnly = false) {
    currentTrack = getTrackById(selectedTrackId);
    if (gl) buildTrackMeshes(gl, currentTrack);
    const samples = currentTrack.samples;
    const len = samples.length;
    const chosenModel = CAR_MODELS.find((m) => m.id === selectedCarId) || CAR_MODELS[0];
    const tuning = getCarTuning(profile, chosenModel.id);

    cars = [];
    skids = [];
    particles = [];

    const gridSlots = [
      { back: 6, lateral: -0.24 },
      { back: 10, lateral: 0.24 },
      { back: 14, lateral: -0.24 },
      { back: 18, lateral: 0.24 },
    ];

    const racerCount = attractOnly ? 3 : selectedMode === 'race' ? 4 : 1;

    for (let i = 0; i < racerCount; i++) {
      const slot = gridSlots[i];
      const idx = (len - slot.back) % len;
      const smp = samples[idx];
      const offset = slot.lateral * currentTrack.roadWidth;
      const x = smp.x + smp.rx * offset;
      const z = smp.z + smp.rz * offset;

      const isPlayer = !attractOnly && i === racerCount - 1;
      if (isPlayer) {
        const car = new Car3D({
          x,
          y: smp.y,
          z,
          yaw: smp.yaw,
          model: chosenModel,
          isPlayer: true,
          role: 'racer',
          name: 'You',
          colorOverride: tuning.paintColor,
          stripeOverride: tuning.stripeColor,
          neonColor: tuning.neonColor,
          spoilerId: tuning.spoilerId,
          tuning,
        });
        car.trackIndex = idx;
        car.mesh = getCachedCarMesh(`player_${chosenModel.shape}_${tuning.paintColor}_${tuning.stripeColor}_${tuning.spoilerId}`, {
          color: tuning.paintColor,
          stripe: tuning.stripeColor,
          role: 'racer',
          shape: chosenModel.shape,
          spoilerId: tuning.spoilerId,
        });
        playerCar = car;
        cars.push(car);
      } else {
        const aiModel = CAR_MODELS[(i + 2) % CAR_MODELS.length];
        const pal = AI_PALETTES[i % AI_PALETTES.length];
        const car = new Car3D({
          x,
          y: smp.y,
          z,
          yaw: smp.yaw,
          model: aiModel,
          isPlayer: false,
          role: 'racer',
          name: `${aiModel.shortName}`,
          colorOverride: pal.color,
          stripeOverride: pal.stripe,
          neonColor: currentTrack.id === 'neon' ? pal.color : null,
          spoilerId: 'street',
          aiSkill: 0.89 + i * 0.055,
          aiLaneOffset: (i - 1) * 0.28,
        });
        car.trackIndex = idx;
        car.mesh = getCachedCarMesh(`ai_${aiModel.shape}_${pal.name}`, {
          color: pal.color,
          stripe: pal.stripe,
          role: 'racer',
          shape: aiModel.shape,
          spoilerId: 'street',
        });
        cars.push(car);
      }
    }

    if (attractOnly) {
      playerCar = cars[0];
    } else if (selectedMode === 'race' || selectedMode === 'pursuit') {
      spawnTrafficCars(currentTrack, 10);
    }

    if (!attractOnly && selectedMode === 'pursuit') {
      spawnPoliceCar(-18, false, -0.4);
      spawnPoliceCar(-26, false, 0.4);
    }

    if (!attractOnly && selectedMode !== 'timetrial') {
      mysteryCrates = [
        spawnMysteryCrateAt(38),
        spawnMysteryCrateAt(Math.floor(len * 0.42)),
        spawnMysteryCrateAt(Math.floor(len * 0.72)),
      ];
    } else {
      mysteryCrates = [];
    }
    spikeStrips = [];

    // Snap chase camera behind player
    const fx = Math.sin(playerCar.yaw);
    const fz = Math.cos(playerCar.yaw);
    cam.eye = [playerCar.x - fx * 10, playerCar.y + 4, playerCar.z - fz * 10];
    cam.target = [playerCar.x + fx * 9, playerCar.y + 1.2, playerCar.z + fz * 9];
    cam.fov = 64;
    cam.shake = 0;
  }

  function setupAttractMode() {
    state = 'menu';
    spawnCarsForRace(true);
    setHudVisible(false);
    pursuitHud.classList.add('hidden');
    radioBanner.classList.add('hidden');
    sound.updateContinuous({ active: false });
  }

  function startRace() {
    sound.init();
    menuOverlay.classList.add('hidden');
    garageOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    resultsOverlay.classList.add('hidden');
    wrongWayBanner.classList.add('hidden');
    driftPopup.classList.add('hidden');
    eventFeed.innerHTML = '';

    sessionCash = 0;
    bounty = 0;
    heatLevel = 1;
    bustedMeter = 0;
    evadeMeter = 0;
    nearMissCount = 0;
    takedownCount = 0;
    roadblockTimer = 14;
    copSpawnTimer = 6;
    raceCopSpawned = false;
    bossSpawned = false;
    bossCar = null;
    radioTimer = 0;
    spikeSpawnTimer = 11;
    lightningTimer = 13;
    lightningFlash = 0;
    radioBanner.classList.add('hidden');
    currentGear = 1;
    gearLabel = '1';
    currentRpm = 0.22;
    shiftCooldown = 0;

    spawnCarsForRace(false);
    setHudVisible(true);
    refreshCashDisplays();

    state = 'countdown';
    countdownTimer = 3.2;
    lastCountdownInt = 4;
    raceTime = 0;
    lapStartTime = 0;
    bestLapThisRun = Infinity;

    if (selectedMode === 'pursuit') {
      pursuitHud.classList.remove('hidden');
      hudPosLabel.textContent = 'HEAT';
      hudPos.innerHTML = `1<small>/5</small>`;
      hudLapLabel.textContent = 'TAKEDOWNS';
      hudLap.textContent = '0';
      hudBestLabel.textContent = 'NEAR MISS';
      hudBest.textContent = '0';
    } else {
      pursuitHud.classList.add('hidden');
      hudPosLabel.textContent = 'POS';
      hudLapLabel.textContent = 'LAP';
      hudBestLabel.textContent = 'BEST';
      const storedBest = getStoredBestLap(currentTrack.id);
      hudBest.textContent = storedBest ? formatTime(storedBest) : '--:--.--';
      hudPos.innerHTML = selectedMode === 'race' ? `4<small>/4</small>` : `TT`;
      hudLap.innerHTML = `1<small>/${TOTAL_LAPS}</small>`;
    }

    hudTime.textContent = '00:00.00';
    hudDriftTotal.textContent = '0';
  }

  function togglePause() {
    if (state === 'racing' || state === 'countdown') {
      state = 'paused';
      pauseOverlay.classList.remove('hidden');
      sound.updateContinuous({ active: false });
    } else if (state === 'paused') {
      state = 'racing';
      pauseOverlay.classList.add('hidden');
    }
  }

  function finishRace(outcome = 'complete') {
    state = 'results';
    sound.updateContinuous({ active: false });
    setHudVisible(false);
    pursuitHud.classList.add('hidden');
    radioBanner.classList.add('hidden');
    wrongWayBanner.classList.add('hidden');
    driftPopup.classList.add('hidden');

    if (playerCar.currentDriftPoints > 0) {
      playerCar.totalDriftScore += Math.round(playerCar.currentDriftPoints * playerCar.driftMultiplier);
      playerCar.currentDriftPoints = 0;
    }

    const driftBonus = Math.floor(playerCar.totalDriftScore / 15);
    let totalEarned = sessionCash + driftBonus;

    if (selectedMode === 'race') {
      const standings = getStandings();
      const playerRank = standings.findIndex((c) => c.isPlayer) + 1;
      const prize = [1200, 750, 450, 250][playerRank - 1] || 200;
      totalEarned += prize;
      if (bossCar && standings.indexOf(bossCar) > standings.indexOf(playerCar)) {
        totalEarned += 1000;
        pushToast('🕶️ BEAT THE PHANTOM +$1,000!', 'gold');
      }

      resultsTag.textContent = 'STREET RACE COMPLETE';
      resultsTitle.textContent = `${ordinal(playerRank).toUpperCase()} PLACE!`;

      resultsTable.innerHTML = '';
      standings.forEach((c, idx) => {
        const row = document.createElement('div');
        row.className = `result-row ${c.isPlayer ? 'player' : ''}`;
        const timeLabel = c.finished ? formatTime(c.finishTime) : 'Racing';
        row.innerHTML = `<span>${idx + 1}. ${c.name}</span><span>${timeLabel}</span>`;
        resultsTable.appendChild(row);
      });
    } else if (selectedMode === 'pursuit') {
      if (outcome === 'busted') {
        totalEarned = Math.floor(totalEarned * 0.35);
        resultsTag.textContent = 'PURSUIT ENDED';
        resultsTitle.textContent = 'BUSTED!';
      } else {
        const escapeBonus = 800 + Math.floor(bounty * 0.25);
        totalEarned += escapeBonus;
        resultsTag.textContent = 'MOST WANTED';
        resultsTitle.textContent = 'EVADED THE COPS!';
      }
      resultsTable.innerHTML = `
        <div class="result-row player"><span>Peak Heat Level</span><span>HEAT ${heatLevel}</span></div>
        <div class="result-row"><span>Bounty Accrued</span><span>${formatMoney(bounty)}</span></div>
        <div class="result-row"><span>Cop Takedowns</span><span>${takedownCount}</span></div>
      `;
    } else {
      totalEarned += 350;
      resultsTag.textContent = 'TIME TRIAL COMPLETE';
      resultsTitle.textContent = 'FINISH!';
      resultsTable.innerHTML = '';
    }

    profile.cash += totalEarned;
    saveProfile(profile);
    sound.playCash();

    resultsCashBanner.textContent = `+${formatMoney(totalEarned)} EARNED`;
    const bestLabel = Number.isFinite(bestLapThisRun) ? formatTime(bestLapThisRun) : '--:--.--';
    resultsStats.innerHTML = `
      <div><span>Time</span><strong>${formatTime(raceTime)}</strong></div>
      <div><span>${selectedMode === 'pursuit' ? 'Near Misses' : 'Best Lap'}</span><strong>${selectedMode === 'pursuit' ? nearMissCount : bestLabel}</strong></div>
      <div><span>Drift Score</span><strong>${playerCar.totalDriftScore.toLocaleString()}</strong></div>
    `;

    resultsOverlay.classList.remove('hidden');
  }

  function getStandings() {
    const racers = cars.filter((c) => c.role === 'racer');
    return racers.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  function resetPlayerToTrack() {
    if (!playerCar || state !== 'racing') return;
    const proj = projectOntoTrack(currentTrack, playerCar.x, playerCar.z, playerCar.trackIndex);
    const smp = currentTrack.samples[proj.index];
    playerCar.x = smp.x;
    playerCar.y = smp.y;
    playerCar.z = smp.z;
    playerCar.vx = 0;
    playerCar.vz = 0;
    playerCar.yaw = smp.yaw;
    playerCar.prevRearLeft = null;
    playerCar.prevRearRight = null;
  }

  function cycleCamera() {
    camPresetIdx = (camPresetIdx + 1) % CAM_PRESETS.length;
    pushToast(`📷 CAMERA: ${CAM_PRESETS[camPresetIdx].name.toUpperCase()}`);
  }

  // Button listeners
  document.getElementById('btn-start').onclick = startRace;
  document.getElementById('btn-resume').onclick = togglePause;
  document.getElementById('btn-restart').onclick = startRace;
  document.getElementById('btn-play-again').onclick = startRace;

  document.getElementById('btn-menu').onclick = () => {
    pauseOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    renderMenuOptions();
    setupAttractMode();
  };

  document.getElementById('btn-results-menu').onclick = () => {
    resultsOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    renderMenuOptions();
    setupAttractMode();
  };

  btnCam.onclick = cycleCamera;
  btnPause.onclick = togglePause;
  btnMute.onclick = () => {
    sound.init();
    sound.setMuted(!sound.muted);
    btnMute.textContent = sound.muted ? '🔇' : '🔊';
  };

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (state !== 'menu') e.preventDefault();
    }
    keys.add(code);

    if (code === 'Escape' || code === 'KeyP') {
      if (state === 'racing' || state === 'paused' || state === 'countdown') {
        togglePause();
      }
    } else if (code === 'KeyM') {
      btnMute.click();
    } else if (code === 'KeyV') {
      if (state === 'racing' || state === 'countdown') cycleCamera();
    } else if (code === 'KeyR') {
      resetPlayerToTrack();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  function bindTouch(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => {
      e.preventDefault();
      touchState[key] = true;
    };
    const off = (e) => {
      e.preventDefault();
      touchState[key] = false;
    };
    el.addEventListener('touchstart', on, { passive: false });
    el.addEventListener('touchend', off, { passive: false });
    el.addEventListener('touchcancel', off, { passive: false });
  }
  bindTouch('touch-left-btn', 'left');
  bindTouch('touch-right-btn', 'right');
  bindTouch('touch-gas-btn', 'gas');
  bindTouch('touch-brake-btn', 'brake');
  bindTouch('touch-drift-btn', 'drift');
  bindTouch('touch-nitro-btn', 'nitro');
  bindTouch('touch-slomo-btn', 'slomo');

  function getPlayerInput() {
    const up = keys.has('ArrowUp') || keys.has('KeyW') || touchState.gas;
    const down = keys.has('ArrowDown') || keys.has('KeyS') || touchState.brake;
    const left = keys.has('ArrowLeft') || keys.has('KeyA') || touchState.left;
    const right = keys.has('ArrowRight') || keys.has('KeyD') || touchState.right;
    const handbrake = keys.has('Space') || touchState.drift;
    const nitro = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyX') || touchState.nitro;
    const slomo = keys.has('KeyC') || keys.has('KeyE') || touchState.slomo;

    return {
      throttle: (up ? 1 : 0) - (down ? 1 : 0),
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      handbrake,
      nitro,
      slomo,
    };
  }

  // 3D Skidmarks & Particles
  function addSkid(l1, l2, r1, r2) {
    skids.push({ a: l1, b: l2 });
    skids.push({ a: r1, b: r2 });
    if (skids.length > MAX_SKIDS) skids.splice(0, skids.length - MAX_SKIDS);
  }

  function addSmoke(x, y, z) {
    particles.push({
      x: x + (Math.random() - 0.5) * 0.4,
      y: y + 0.1,
      z: z + (Math.random() - 0.5) * 0.4,
      vx: (Math.random() - 0.5) * 2.5,
      vy: 1.5 + Math.random() * 1.5,
      vz: (Math.random() - 0.5) * 2.5,
      size: 0.45 + Math.random() * 0.35,
      grow: 1.4,
      life: 0.45,
      maxLife: 0.45,
      color: [0.85, 0.88, 0.94],
    });
  }

  function addFlame(x, y, z, yaw) {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const spd = 10 + Math.random() * 6;
    particles.push({
      x: x + (Math.random() - 0.5) * 0.5,
      y,
      z: z + (Math.random() - 0.5) * 0.5,
      vx: -fx * spd + (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 1.2,
      vz: -fz * spd + (Math.random() - 0.5) * 2,
      size: 0.4 + Math.random() * 0.25,
      grow: -1.2,
      life: 0.18,
      maxLife: 0.18,
      color: Math.random() < 0.5 ? [0.0, 0.95, 1.0] : [0.35, 0.78, 1.0],
    });
  }

  function addSparks(x, y, z, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 14;
      particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: 3 + Math.random() * 6,
        vz: Math.sin(a) * spd,
        size: 0.22,
        grow: -0.3,
        life: 0.32,
        maxLife: 0.32,
        color: Math.random() < 0.5 ? [1.0, 0.88, 0.28] : [1.0, 0.55, 0.18],
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.size = Math.max(0.05, p.size + p.grow * dt);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  const rainDrops = Array.from({ length: 130 }, () => ({
    x: (Math.random() - 0.5) * 44,
    y: Math.random() * 16,
    z: (Math.random() - 0.5) * 44,
    vy: 22 + Math.random() * 8,
  }));

  function updateRain(dt) {
    const cx = cam.target[0];
    const cy = cam.target[1];
    const cz = cam.target[2];
    for (const r of rainDrops) {
      r.y -= r.vy * dt;
      if (r.y < cy - 2) {
        r.x = cx + (Math.random() - 0.5) * 46;
        r.y = cy + 12 + Math.random() * 8;
        r.z = cz + (Math.random() - 0.5) * 46;
      }
    }
  }

  function drawDynamic3DFX(timeSec) {
    if (!gl) return;

    // 1. Skidmark ribbons on road
    if (skids.length > 0) {
      const skidBuilder = new MeshBuilder();
      for (let i = 0; i < skids.length; i++) {
        const s = skids[i];
        const alpha = (i / skids.length) * 0.48 + 0.16;
        const hw = 0.16;
        skidBuilder.addQuad(
          [s.a.x - hw, s.a.y, s.a.z],
          [s.a.x + hw, s.a.y, s.a.z],
          [s.b.x + hw, s.b.y, s.b.z],
          [s.b.x - hw, s.b.y, s.b.z],
          [0.04, 0.04, 0.06], alpha, [0, 1, 0]
        );
      }
      renderer.drawDynamicBuilder(skidBuilder, 0.85, false, null);
    }

    // 2. Soft Contact Shadows, Neon Underglow, Lens Flares & Soft Billboard Particles
    const shadowAndSpriteBuilder = new MeshBuilder();
    const glowQuadBuilder = new MeshBuilder();
    const flashPhase = Math.floor(timeSec * 12) % 2 === 0;

    const camDx = cam.eye[0] - cam.target[0];
    const camDz = cam.eye[2] - cam.target[2];
    const camLen = Math.hypot(camDx, camDz) || 1;
    const bx = -camDz / camLen;
    const bz = camDx / camLen;

    const addBillboard = (x, y, z, size, col, alpha) => {
      shadowAndSpriteBuilder.addQuad(
        [x - bx * size, y - size, z - bz * size],
        [x + bx * size, y - size, z + bz * size],
        [x + bx * size, y + size, z + bz * size],
        [x - bx * size, y + size, z - bz * size],
        col, alpha, [0, 1, 0]
      );
    };

    for (const c of cars) {
      const fx = Math.sin(c.yaw);
      const fz = Math.cos(c.yaw);
      const rx = -Math.cos(c.yaw);
      const rz = Math.sin(c.yaw);

      // Soft ground contact shadow under every car
      const sy = c.y + 0.035;
      const shl = c.length * 0.62;
      const shw = c.width * 0.72;
      shadowAndSpriteBuilder.addQuad(
        [c.x - fx * shl - rx * shw, sy, c.z - fz * shl - rz * shw],
        [c.x - fx * shl + rx * shw, sy, c.z - fz * shl + rz * shw],
        [c.x + fx * shl + rx * shw, sy, c.z + fz * shl + rz * shw],
        [c.x + fx * shl - rx * shw, sy, c.z + fz * shl - rz * shw],
        [0, 0, 0], 0.72, [0, 1, 0]
      );

      // Neon underglow aura
      if (c.neonColor) {
        const rgb = hexToRgb(c.neonColor);
        const uy = c.y + 0.055;
        const hl = c.length * 0.62;
        const hw = c.width * 0.85;
        shadowAndSpriteBuilder.addQuad(
          [c.x - fx * hl - rx * hw, uy, c.z - fz * hl - rz * hw],
          [c.x - fx * hl + rx * hw, uy, c.z - fz * hl + rz * hw],
          [c.x + fx * hl + rx * hw, uy, c.z + fz * hl + rz * hw],
          [c.x + fx * hl - rx * hw, uy, c.z + fz * hl - rz * hw],
          rgb, 0.58, [0, 1, 0]
        );
      }

      // Brake & Headlight Lens Flares
      if (c.disabledTimer <= 0) {
        const brakeSize = (c.isBraking || c.isDrifting) ? 0.85 : 0.42;
        const brakeAlpha = (c.isBraking || c.isDrifting) ? 0.72 : 0.36;
        for (const side of [-1, 1]) {
          addBillboard(
            c.x - fx * (c.length * 0.52) + rx * (side * c.width * 0.31),
            c.y + 0.58,
            c.z - fz * (c.length * 0.52) + rz * (side * c.width * 0.31),
            brakeSize, [1.0, 0.1, 0.18], brakeAlpha
          );
          if (!c.isPlayer) {
            addBillboard(
              c.x + fx * (c.length * 0.52) + rx * (side * c.width * 0.31),
              c.y + 0.52,
              c.z + fz * (c.length * 0.52) + rz * (side * c.width * 0.31),
              0.68, [0.95, 0.98, 1.0], 0.55
            );
          }
        }
      }

      // Police flashing lightbar & road reflection glow
      if (c.role === 'police' && c.disabledTimer <= 0) {
        const barY = c.y + 1.32;
        const redCol = flashPhase ? [1, 0.1, 0.2] : [0.15, 0.15, 0.22];
        const blueCol = flashPhase ? [0.15, 0.15, 0.22] : [0.05, 0.6, 1.0];
        glowQuadBuilder.addBox(c.x - rx * 0.34, barY, c.z - rz * 0.34, 0.6, 0.18, 0.34, redCol, 1, true);
        glowQuadBuilder.addBox(c.x + rx * 0.34, barY, c.z + rz * 0.34, 0.6, 0.18, 0.34, blueCol, 1, true);

        const glowCol = flashPhase ? [1, 0.12, 0.25] : [0.05, 0.55, 1.0];
        const gy = c.y + 0.07;
        shadowAndSpriteBuilder.addQuad(
          [c.x - 4.8, gy, c.z - 4.8],
          [c.x + 4.8, gy, c.z - 4.8],
          [c.x + 4.8, gy, c.z + 4.8],
          [c.x - 4.8, gy, c.z + 4.8],
          glowCol, 0.34, [0, 1, 0]
        );
      }
    }

    // Soft camera-facing circular billboards for tire smoke, NOS flame & sparks
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife) * 0.65;
      addBillboard(p.x, p.y, p.z, p.size * 0.75, p.color, alpha);
    }

    // 3D falling rain streaks
    for (const r of rainDrops) {
      glowQuadBuilder.addQuad(
        [r.x - bx * 0.02, r.y, r.z - bz * 0.02],
        [r.x + bx * 0.02, r.y, r.z + bz * 0.02],
        [r.x + bx * 0.02, r.y + 0.9, r.z + bz * 0.02],
        [r.x - bx * 0.02, r.y + 0.9, r.z - bz * 0.02],
        [0.72, 0.86, 1.0], 0.28, [0, 1, 0]
      );
    }

    // 3D Rotating Mystery Contraband Crates
    for (const cr of mysteryCrates) {
      const bob = Math.sin(timeSec * 3.5 + cr.index) * 0.25;
      const pulseCol = Math.floor(timeSec * 4) % 2 === 0 ? [1.0, 0.8, 0.15] : [0.95, 0.2, 0.85];
      glowQuadBuilder.addBox(cr.x, cr.y + bob, cr.z, 1.35, 1.35, 1.35, pulseCol, 0.9, true);
      addBillboard(cr.x, cr.y + bob, cr.z, 2.2, pulseCol, 0.42);
    }

    // 3D Glowing Spike Strips
    for (const sp of spikeStrips) {
      if (sp.triggered) continue;
      const hw = sp.width * 0.5;
      const col = flashPhase ? [1.0, 0.15, 0.2] : [1.0, 0.65, 0.1];
      glowQuadBuilder.addQuad(
        [sp.x - sp.rx * hw, sp.y, sp.z - sp.rz * hw],
        [sp.x + sp.rx * hw, sp.y, sp.z + sp.rz * hw],
        [sp.x + sp.rx * hw, sp.y + 0.28, sp.z + sp.rz * hw],
        [sp.x - sp.rx * hw, sp.y + 0.28, sp.z - sp.rz * hw],
        col, 0.92, [0, 1, 0]
      );
    }

    renderer.drawDynamicBuilder(shadowAndSpriteBuilder, 1.0, false, renderer.textures.softCircle);
    renderer.drawDynamicBuilder(glowQuadBuilder, 1.0, false, null);
  }

  function drawMinimap() {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    minimapCtx.clearRect(0, 0, w, h);

    const b = currentTrack.bounds;
    const spanX = b.maxX - b.minX || 1;
    const spanZ = b.maxZ - b.minZ || 1;
    const pad = 16;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const ox = (w - spanX * scale) * 0.5 - b.minX * scale;
    const oz = (h - spanZ * scale) * 0.5 - b.minZ * scale;

    minimapCtx.strokeStyle = 'rgba(255,255,255,0.28)';
    minimapCtx.lineWidth = 6;
    minimapCtx.lineJoin = 'round';
    minimapCtx.beginPath();
    currentTrack.samples.forEach((s, i) => {
      const px = s.x * scale + ox;
      const py = s.z * scale + oz;
      if (i === 0) minimapCtx.moveTo(px, py);
      else minimapCtx.lineTo(px, py);
    });
    minimapCtx.closePath();
    minimapCtx.stroke();

    for (const c of cars) {
      if (c.role === 'traffic') continue;
      const cx = c.x * scale + ox;
      const cy = c.z * scale + oz;
      if (c.role === 'police') {
        minimapCtx.fillStyle = Math.floor(performance.now() / 160) % 2 === 0 ? '#ff2e4c' : '#3b82f6';
        minimapCtx.beginPath();
        minimapCtx.arc(cx, cy, 3.8, 0, Math.PI * 2);
        minimapCtx.fill();
      } else {
        minimapCtx.fillStyle = c.isPlayer ? '#00e5ff' : c.color;
        minimapCtx.beginPath();
        minimapCtx.arc(cx, cy, c.isPlayer ? 4.8 : 3.4, 0, Math.PI * 2);
        minimapCtx.fill();
        if (c.isPlayer) {
          minimapCtx.strokeStyle = '#ffffff';
          minimapCtx.lineWidth = 1.5;
          minimapCtx.stroke();
        }
      }
    }
  }

  function drawScreenFX() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    fxCtx.clearRect(0, 0, vw, vh);
    if (state !== 'racing') return;

    if (playerCar && (playerCar.nitroActive || playerCar.padBoostTimer > 0)) {
      const cx = vw * 0.5;
      const cy = vh * 0.5;
      const grad = fxCtx.createRadialGradient(cx, cy, vw * 0.25, cx, cy, vw * 0.65);
      grad.addColorStop(0, 'rgba(0, 229, 255, 0)');
      grad.addColorStop(1, 'rgba(0, 180, 255, 0.24)');
      fxCtx.fillStyle = grad;
      fxCtx.fillRect(0, 0, vw, vh);

      fxCtx.strokeStyle = 'rgba(180, 245, 255, 0.34)';
      fxCtx.lineWidth = 2;
      for (let i = 0; i < 20; i++) {
        const angle = (i / 20) * Math.PI * 2 + (performance.now() * 0.009);
        const r1 = Math.min(vw, vh) * (0.34 + (i % 3) * 0.05);
        const r2 = Math.max(vw, vh) * 0.66;
        fxCtx.beginPath();
        fxCtx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
        fxCtx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
        fxCtx.stroke();
      }
    }

    if (playerCar && playerCar.speedbreakerActive) {
      fxCtx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      fxCtx.fillRect(0, 0, vw, vh);
    }

    if (bustedMeter > 25) {
      fxCtx.fillStyle = `rgba(255, 30, 50, ${(bustedMeter / 100) * 0.28})`;
      fxCtx.fillRect(0, 0, vw, vh);
    }

    if (lightningFlash > 0) {
      fxCtx.fillStyle = `rgba(210, 232, 255, ${lightningFlash * 0.52})`;
      fxCtx.fillRect(0, 0, vw, vh);
    }
  }

  const carCallbacks = {
    onSkid: addSkid,
    onSmoke: addSmoke,
    onFlame: addFlame,
    onBoostPad: () => {
      sound.playBoostPad();
      cam.shake = Math.max(cam.shake, 0.35);
    },
    onDriftBanked: (pts) => {
      const cashAdd = Math.floor(pts / 20);
      if (cashAdd >= 10) {
        sessionCash += cashAdd;
        if (selectedMode === 'pursuit') bounty += pts;
        pushToast(`DRIFT BANKED +$${cashAdd}`, 'gold');
      }
    },
    onBump: (strength, sx, sy, sz) => {
      sound.playBump(strength);
      cam.shake = Math.max(cam.shake, 0.45 * strength);
      if (sx !== undefined) addSparks(sx, sy, sz, Math.round(6 + strength * 10));
    },
    onCopTakedown: (cop) => {
      if (cop && cop.isBoss) {
        takedownCount += 1;
        sessionCash += 1500;
        bounty += 2500;
        playerCar.nitro = 100;
        sound.playTakedown();
        cam.shake = Math.max(cam.shake, 0.85);
        pushToast('🕶️ BOSS TAKEDOWN +$1,500!', 'gold');
        return;
      }
      takedownCount += 1;
      sessionCash += 400;
      bounty += 900;
      playerCar.nitro = Math.min(100, playerCar.nitro + 35);
      sound.playTakedown();
      cam.shake = Math.max(cam.shake, 0.65);
      pushToast('💥 COP TAKEDOWN +$400', 'danger');
    },
    onLapComplete: (car) => {
      if (state !== 'racing' || car.finished) return;

      if (car.isPlayer) {
        const lapDuration = raceTime - lapStartTime;
        lapStartTime = raceTime;
        if (lapDuration < bestLapThisRun) bestLapThisRun = lapDuration;
        const isNewRecord = saveBestLap(currentTrack.id, lapDuration);
        const bestSaved = getStoredBestLap(currentTrack.id);
        if (selectedMode !== 'pursuit' && bestSaved) hudBest.textContent = formatTime(bestSaved);
        sound.playLap();

        if (selectedMode !== 'pursuit' && car.lap >= TOTAL_LAPS) {
          car.finished = true;
          car.finishTime = raceTime;
          finishRace('complete');
          return;
        }

        car.lap += 1;
        if (selectedMode === 'race' && car.lap === 2 && !raceCopSpawned) {
          raceCopSpawned = true;
          spawnPoliceCar(-16, false, 0);
          showRadio('DISPATCH: Illegal street race detected — Interceptor pursuing!', 3.4);
          spawnBlacklistBoss();
        }
        if (selectedMode !== 'pursuit') {
          if (car.lap === TOTAL_LAPS) showBanner('FINAL LAP!', 1.6, '#ffc83d');
          else showBanner(isNewRecord ? 'NEW BEST LAP!' : `LAP ${car.lap}`, 1.3, '#00e5ff');
        }
      } else if (car.role === 'racer') {
        if (car.lap >= TOTAL_LAPS) {
          car.finished = true;
          car.finishTime = raceTime;
        } else {
          car.lap += 1;
        }
      }
    },
  };

  function updateNearMisses() {
    if (!playerCar || playerCar.getSpeed() < 28) return;
    for (const c of cars) {
      if (c.role !== 'traffic' || c.nearMissCooldown > 0) continue;
      const d = Math.hypot(c.x - playerCar.x, c.z - playerCar.z);
      if (d < 5.6 && d > c.radius + playerCar.radius + 0.15) {
        c.nearMissCooldown = 2.5;
        nearMissCount += 1;
        sessionCash += 150;
        bounty += 250;
        playerCar.nitro = Math.min(100, playerCar.nitro + 18);
        playerCar.speedbreaker = Math.min(100, playerCar.speedbreaker + 14);
        sound.playNearMiss();
        pushToast('⚡ NEAR MISS +$150', 'gold');
      }
    }
  }

  function updateSuspenseEvents(dt) {
    if (!playerCar) return;

    // 1. Mystery Crates pickup & surprise outcome
    for (let i = 0; i < mysteryCrates.length; i++) {
      const cr = mysteryCrates[i];
      if (Math.hypot(playerCar.x - cr.x, playerCar.z - cr.z) < 3.4) {
        const roll = Math.random();
        if (roll < 0.34) {
          const bonus = 500 + Math.floor(Math.random() * 5) * 150;
          sessionCash += bonus;
          sound.playMysteryBox();
          pushToast(`❓ MYSTERY DROP: +$${bonus} CASH!`, 'gold');
        } else if (roll < 0.64) {
          playerCar.nitro = 100;
          playerCar.padBoostTimer = 2.4;
          sound.playMysteryBox();
          pushToast('⚡ MYSTERY DROP: OVERDRIVE NOS!', '');
        } else if (roll < 0.85) {
          sound.playEMP();
          cam.shake = Math.max(cam.shake, 0.6);
          let zapped = 0;
          for (const c of cars) {
            if (c.role === 'police' && c.disabledTimer <= 0 && Math.hypot(c.x - playerCar.x, c.z - playerCar.z) < 55) {
              c.disabledTimer = 6.0;
              zapped += 1;
            }
          }
          addSparks(playerCar.x, playerCar.y + 0.8, playerCar.z, 18);
          pushToast(zapped > 0 ? `🛡 EMP BLAST: ${zapped} COPS FRIED!` : '🛡 EMP CHARGED +$400!', 'gold');
          if (zapped === 0) sessionCash += 400;
        } else {
          sound.playRadioChirp();
          bounty += 600;
          spawnPoliceCar(22, false, 0);
          pushToast('⚠ AMBUSH TRAP! +$600 BOUNTY', 'danger');
        }
        mysteryCrates[i] = spawnMysteryCrateAt(48 + Math.floor(Math.random() * 40));
      }
    }

    // 2. Spike Strips hazard collision
    for (const sp of spikeStrips) {
      if (sp.triggered) continue;
      if (Math.hypot(playerCar.x - sp.x, playerCar.z - sp.z) < sp.width * 0.55) {
        sp.triggered = true;
        playerCar.vx *= 0.45;
        playerCar.vz *= 0.45;
        playerCar.yaw += (Math.random() - 0.5) * 0.45;
        cam.shake = Math.max(cam.shake, 0.9);
        sound.playBump(1.0);
        addSparks(playerCar.x, playerCar.y + 0.3, playerCar.z, 16);
        pushToast('💥 HIT SPIKE STRIP!', 'danger');
      }
    }

    // 3. Thunderstorm Lightning & Thunder
    lightningTimer -= dt;
    if (lightningTimer <= 0) {
      lightningTimer = 15 + Math.random() * 14;
      lightningFlash = 1.0;
      sound.playThunder();
    }
    if (lightningFlash > 0) {
      lightningFlash = Math.max(0, lightningFlash - dt * 4.5);
    }

    // 4. Radio banner auto-hide
    if (radioTimer > 0) {
      radioTimer -= dt;
      if (radioTimer <= 0) radioBanner.classList.add('hidden');
    }
  }

  function updatePursuitSystem(dt) {
    const activeCops = cars.filter((c) => c.role === 'police' && c.disabledTimer <= 0);
    let nearestDist = Infinity;
    for (const cop of activeCops) {
      const d = Math.hypot(cop.x - playerCar.x, cop.z - playerCar.z);
      if (d < nearestDist) nearestDist = d;
    }

    if (selectedMode === 'pursuit') {
      bounty += dt * (45 + heatLevel * 20) * (playerCar.getSpeed() > 30 ? 1.4 : 0.6);
      const newHeat =
        bounty >= 7500 ? 5 : bounty >= 4500 ? 4 : bounty >= 2500 ? 3 : bounty >= 1000 ? 2 : 1;
      if (newHeat > heatLevel) {
        heatLevel = newHeat;
        pushToast(`🔥 HEAT LEVEL ${heatLevel}!`, 'danger');
        showRadio(`DISPATCH: Unit escalation — Suspect now at HEAT ${heatLevel}!`, 3.5);
        if (heatLevel >= 2 && !bossSpawned) {
          spawnBlacklistBoss();
        }
      }

      spikeSpawnTimer -= dt;
      if (spikeSpawnTimer <= 0 && heatLevel >= 2) {
        spikeSpawnTimer = 16 - heatLevel * 1.4;
        spikeStrips = spikeStrips.filter((s) => !s.triggered && Math.hypot(s.x - playerCar.x, s.z - playerCar.z) < 90);
        spawnSpikeStripAhead();
      }

      copSpawnTimer -= dt;
      const targetCops = Math.min(5, heatLevel + 1);
      if (copSpawnTimer <= 0 && activeCops.length < targetCops) {
        spawnPoliceCar(-20, false, (Math.random() - 0.5) * 0.8);
        copSpawnTimer = 5.5;
      }

      roadblockTimer -= dt;
      if (roadblockTimer <= 0 && heatLevel >= 2) {
        roadblockTimer = 17 - heatLevel * 1.5;
        cars = cars.filter((c) => !(c.isRoadblock && Math.hypot(c.x - playerCar.x, c.z - playerCar.z) > 100));
        spawnPoliceCar(32, true, -0.55);
        spawnPoliceCar(32, true, 0.55);
        pushToast('🚧 ROADBLOCK AHEAD!', 'danger');
      }

      const speed = playerCar.getSpeed();
      if (nearestDist < 14 && speed < 6.8) {
        bustedMeter = Math.min(100, bustedMeter + 34 * dt);
        evadeMeter = Math.max(0, evadeMeter - 40 * dt);
        pursuitStatusEl.textContent = 'BUSTING... KEEP MOVING!';
        pursuitBarFill.style.width = `${bustedMeter}%`;
        pursuitBarFill.style.background = '#ff2e4c';
        if (bustedMeter >= 100) {
          finishRace('busted');
          return 0;
        }
      } else if (nearestDist > 52) {
        bustedMeter = Math.max(0, bustedMeter - 35 * dt);
        evadeMeter = Math.min(100, evadeMeter + 19 * dt);
        pursuitStatusEl.textContent = 'COOLDOWN — EVADING!';
        pursuitBarFill.style.width = `${evadeMeter}%`;
        pursuitBarFill.style.background = '#00e5ff';
        if (evadeMeter >= 100) {
          finishRace('evaded');
          return 0;
        }
      } else {
        bustedMeter = Math.max(0, bustedMeter - 28 * dt);
        evadeMeter = Math.max(0, evadeMeter - 30 * dt);
        pursuitStatusEl.textContent = `${activeCops.length} COPS IN PURSUIT`;
        pursuitBarFill.style.width = `${bustedMeter}%`;
        pursuitBarFill.style.background = '#f97316';
      }

      pursuitHeatEl.textContent = `🔥 HEAT ${heatLevel}`;
      pursuitBountyEl.textContent = formatMoney(bounty);
    }

    if (nearestDist < 60) {
      return Math.max(0, 1 - nearestDist / 60);
    }
    return 0;
  }

  function updateGearbox(dt, pInput) {
    if (!playerCar) return;
    if (shiftCooldown > 0) shiftCooldown = Math.max(0, shiftCooldown - dt);

    const fx = Math.sin(playerCar.yaw);
    const fz = Math.cos(playerCar.yaw);
    const vForward = playerCar.vx * fx + playerCar.vz * fz;
    const maxSpd = playerCar.model.maxSpeed * playerCar.speedMult;

    if (vForward < -2.0) {
      gearLabel = 'R';
      currentRpm = Math.min(0.95, 0.25 + Math.abs(vForward) / (maxSpd * 0.38) * 0.7);
      return;
    }

    const sr = Math.max(0, vForward / maxSpd);
    let targetGear = currentGear;
    const upThresh = GEAR_BOUNDS[currentGear];
    const downThresh = GEAR_BOUNDS[currentGear - 1] - 0.03;

    if (currentGear < 6 && sr >= upThresh) {
      targetGear = currentGear + 1;
    } else if (currentGear > 1 && sr < downThresh) {
      targetGear = currentGear - 1;
    }

    if (targetGear !== currentGear && shiftCooldown <= 0) {
      const upshift = targetGear > currentGear;
      sound.playGearShift(upshift);
      currentGear = targetGear;
      shiftCooldown = 0.22;
      if (upshift) cam.shake = Math.max(cam.shake, 0.09);
    }

    gearLabel = String(currentGear);
    const low = GEAR_BOUNDS[currentGear - 1] * 0.82;
    const high = GEAR_BOUNDS[currentGear];
    const baseRpm = 0.2 + ((sr - low) / Math.max(0.08, high - low)) * 0.8;
    const throttleBoost = pInput && pInput.throttle > 0 ? 0.06 : 0;
    currentRpm = Math.max(0.18, Math.min(1.0, baseRpm + throttleBoost));
  }

  function updateHUD() {
    if (!playerCar) return;
    const speedKmh = Math.round(playerCar.getSpeed() * 3.6);
    hudGear.textContent = gearLabel;
    hudSpeed.textContent = speedKmh;
    rpmFill.style.width = `${Math.round(currentRpm * 100)}%`;
    nitroFill.style.width = `${Math.round(playerCar.nitro)}%`;
    speedbreakerFill.style.width = `${Math.round(playerCar.speedbreaker)}%`;
    hudTime.textContent = formatTime(raceTime);
    hudCashPill.textContent = formatMoney(profile.cash + sessionCash);

    if (selectedMode === 'pursuit') {
      hudPos.innerHTML = `${heatLevel}<small>/5</small>`;
      hudLap.textContent = takedownCount;
      hudBest.textContent = nearMissCount;
    } else {
      hudLap.innerHTML = `${Math.min(TOTAL_LAPS, playerCar.lap)}<small>/${TOTAL_LAPS}</small>`;
      if (selectedMode === 'race') {
        const standings = getStandings();
        const rank = standings.findIndex((c) => c.isPlayer) + 1;
        hudPos.innerHTML = `${rank}<small>/${standings.length}</small>`;
      }
    }

    const liveTotal =
      playerCar.totalDriftScore +
      Math.round(playerCar.currentDriftPoints * playerCar.driftMultiplier);
    hudDriftTotal.textContent = liveTotal.toLocaleString();

    if (playerCar.currentDriftPoints > 25) {
      driftPopup.classList.remove('hidden');
      driftPointsEl.textContent = `+${Math.round(playerCar.currentDriftPoints)}`;
      driftMultEl.textContent = `x${playerCar.driftMultiplier.toFixed(1)}`;
    } else {
      driftPopup.classList.add('hidden');
    }

    if (playerCar.wrongWay && state === 'racing') {
      wrongWayBanner.classList.remove('hidden');
    } else {
      wrongWayBanner.classList.add('hidden');
    }

    drawMinimap();
  }

  // Main Loop
  let lastTs = performance.now();
  let wasSlowMo = false;

  function tick(ts) {
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const timeSec = ts / 1000;

    if (!garageOverlay.classList.contains('hidden')) {
      render3DGarageShowroom(timeSec);
    }

    updateRain(rawDt);

    if (state === 'menu') {
      for (const c of cars) {
        const aiInput = c.computeAIInput(rawDt, currentTrack, cars);
        c.update(rawDt, aiInput, currentTrack, { onSkid: addSkid, onSmoke: addSmoke, onFlame: addFlame });
      }
      resolveCarCollisions(cars);
      updateParticles(rawDt);
    } else if (state === 'countdown') {
      countdownTimer -= rawDt;
      const ceilVal = Math.ceil(countdownTimer);
      if (ceilVal < lastCountdownInt && ceilVal >= 1) {
        lastCountdownInt = ceilVal;
        sound.playCountdown(false);
        showBanner(String(ceilVal), 0.9, '#ffffff');
      }
      if (countdownTimer <= 0) {
        state = 'racing';
        sound.playCountdown(true);
        showBanner('GO!', 0.85, '#00e5ff');
      }
      updateHUD();
    } else if (state === 'racing') {
      const pInput = getPlayerInput();
      const slowMoActive = pInput.slomo && playerCar.speedbreaker > 4 && !playerCar.finished;
      playerCar.speedbreakerActive = slowMoActive;

      if (slowMoActive !== wasSlowMo) {
        sound.playSpeedbreaker(slowMoActive);
        wasSlowMo = slowMoActive;
      }

      if (slowMoActive) {
        playerCar.speedbreaker = Math.max(0, playerCar.speedbreaker - 28 * rawDt);
      } else {
        playerCar.speedbreaker = Math.min(100, playerCar.speedbreaker + 5.5 * rawDt);
      }

      const worldDt = slowMoActive ? rawDt * 0.44 : rawDt;
      const playerDt = slowMoActive ? rawDt * 0.68 : rawDt;
      raceTime += worldDt;

      for (const c of cars) {
        let input;
        let stepDt = worldDt;
        if (c.isPlayer && !c.finished) {
          input = pInput;
          stepDt = playerDt;
        } else if (c.role === 'police') {
          input = c.computePoliceInput(worldDt, currentTrack, playerCar, heatLevel);
        } else if (c.role === 'traffic') {
          input = c.computeTrafficInput(currentTrack);
        } else {
          input = c.computeAIInput(worldDt, currentTrack, cars);
        }
        c.update(stepDt, input, currentTrack, carCallbacks);
      }

      resolveCarCollisions(cars, carCallbacks);
      updateNearMisses();
      updateSuspenseEvents(rawDt);
      updateGearbox(rawDt, pInput);
      const sirenIntensity = updatePursuitSystem(worldDt);
      updateParticles(worldDt);

      if (bannerTimer > 0) {
        bannerTimer -= rawDt;
        if (bannerTimer <= 0) centerBanner.classList.add('hidden');
      }

      sound.updateContinuous({
        active: true,
        speedRatio: Math.min(1.25, playerCar.getSpeed() / playerCar.model.maxSpeed),
        rpmRatio: currentRpm,
        enginePitch: playerCar.model.enginePitch || 1.0,
        driftIntensity: playerCar.driftIntensity,
        nitroActive: playerCar.nitroActive || playerCar.padBoostTimer > 0,
        sirenIntensity,
        slowMo: slowMoActive,
      });

      updateHUD();
    }

    // 3D Chase Camera Update
    if (playerCar && gl) {
      const preset = CAM_PRESETS[camPresetIdx];
      const fx = Math.sin(playerCar.yaw);
      const fz = Math.cos(playerCar.yaw);
      const speedRatio = Math.min(1, playerCar.getSpeed() / 76);

      const dynamicDist = preset.dist > 0 ? preset.dist + speedRatio * 1.8 + (playerCar.nitroActive ? 1.2 : 0) : preset.dist;
      const desiredEye = [
        playerCar.x - fx * dynamicDist,
        playerCar.y + preset.height,
        playerCar.z - fz * dynamicDist,
      ];
      const desiredTarget = [
        playerCar.x + fx * preset.lookAhead,
        playerCar.y + 1.15,
        playerCar.z + fz * preset.lookAhead,
      ];

      const camFollow = preset.dist < 0 ? 1 : Math.min(1, rawDt * 9);
      for (let k = 0; k < 3; k++) {
        cam.eye[k] += (desiredEye[k] - cam.eye[k]) * camFollow;
        cam.target[k] += (desiredTarget[k] - cam.target[k]) * Math.min(1, rawDt * 12);
      }

      if (cam.shake > 0) {
        cam.shake = Math.max(0, cam.shake - rawDt * 2.2);
      }
      const shakeEye = [
        cam.eye[0] + (Math.random() - 0.5) * cam.shake,
        cam.eye[1] + (Math.random() - 0.5) * cam.shake,
        cam.eye[2] + (Math.random() - 0.5) * cam.shake,
      ];

      const targetFov = 62 + speedRatio * 10 + (playerCar.nitroActive ? 9 : 0) - (playerCar.speedbreakerActive ? 6 : 0);
      cam.fov += (targetFov - cam.fov) * Math.min(1, rawDt * 6);

      const fogRgb = hexToRgb(currentTrack.palette.fog);

      // Compute dynamic headlight & nearest police siren light for fragment shader
      const headPos = [playerCar.x + fx * 2.1, playerCar.y + 0.85, playerCar.z + fz * 2.1];
      const headDir = [fx, -0.075, fz];
      let copPos = [0, -100, 0];
      let copCol = [0, 0, 0];
      let bestCopDist = Infinity;
      for (const c of cars) {
        if (c.role === 'police' && c.disabledTimer <= 0) {
          const d = Math.hypot(c.x - playerCar.x, c.z - playerCar.z);
          if (d < bestCopDist) {
            bestCopDist = d;
            copPos = [c.x, c.y + 1.6, c.z];
            const flashPhase = Math.floor(timeSec * 12) % 2 === 0;
            copCol = flashPhase ? [1.0, 0.12, 0.22] : [0.08, 0.55, 1.0];
          }
        }
      }

      renderer.beginFrame(shakeEye, cam.target, [0, 1, 0], cam.fov, fogRgb, 0.004, {
        headPos,
        headDir,
        copPos,
        copCol,
      });

      // Draw textured 3D road, skyscrapers & street props
      if (currentTrack.meshes) {
        renderer.drawMesh(currentTrack.meshes.road, renderer.identity, 0.0, 0.72, renderer.textures.asphalt);
        renderer.drawMesh(currentTrack.meshes.city, renderer.identity, 0.0, 0.35, renderer.textures.building);
        renderer.drawMesh(currentTrack.meshes.solid, renderer.identity, 0.0, 0.22, null);
        renderer.drawMesh(currentTrack.meshes.glow, renderer.identity, 1.0, 0.0, null);
      }

      // Draw all sculpted 3D cars with glossy clearcoat paint & reflective glass
      for (const c of cars) {
        if (!c.mesh) continue;
        if (c.isPlayer && preset.dist < 0) continue;
        Mat4.fromTRS(carModelMat, c.x, c.y, c.z, -c.pitch, c.yaw, c.roll);
        renderer.drawMesh(c.mesh.solid, carModelMat, 0.0, 0.88, null);
        if (c.mesh.glass) renderer.drawMesh(c.mesh.glass, carModelMat, 0.0, 1.35, null);
        renderer.drawMesh(c.mesh.glow, carModelMat, 1.0, 0.0, null);
      }

      // Draw dynamic 3D FX (skids, contact shadows, neon underglow, police strobes, soft particles)
      drawDynamic3DFX(timeSec);
    }

    drawScreenFX();
    requestAnimationFrame(tick);
  }

  // Initialize
  renderMenuOptions();
  setupAttractMode();
  requestAnimationFrame(tick);
})();
