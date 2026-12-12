(() => {
  'use strict';
  window.ApexDrift = window.ApexDrift || {};

  const STORAGE_KEY = 'apex_drift_nfs_profile_v1';

  const PAINT_COLORS = [
    { id: 'bayside', name: 'Bayside Blue', color: '#0284c7', stripe: '#f8fafc', cost: 0 },
    { id: 'crimson', name: 'Crimson Red', color: '#ff2e4c', stripe: '#ffffff', cost: 0 },
    { id: 'silver', name: 'M3 Silver', color: '#e2e8f0', stripe: '#1d4ed8', cost: 0 },
    { id: 'cyan', name: 'Neon Cyan', color: '#00d9ff', stripe: '#0e1726', cost: 300 },
    { id: 'gold', name: 'Solar Gold', color: '#ffc83d', stripe: '#161922', cost: 400 },
    { id: 'lime', name: 'Acid Lime', color: '#39ff14', stripe: '#111811', cost: 400 },
    { id: 'violet', name: 'Midnight Violet', color: '#a855f7', stripe: '#f3e8ff', cost: 500 },
    { id: 'orange', name: 'Arancio Orange', color: '#ff6b1a', stripe: '#141414', cost: 500 },
    { id: 'stealth', name: 'Stealth Black', color: '#1e2430', stripe: '#00e5ff', cost: 800 },
  ];

  const NEON_COLORS = [
    { id: 'none', name: 'Off', color: null, cost: 0 },
    { id: 'cyan', name: 'Cyan', color: '#00e5ff', cost: 350 },
    { id: 'pink', name: 'Hot Pink', color: '#ff2e93', cost: 400 },
    { id: 'lime', name: 'Toxic Green', color: '#39ff14', cost: 400 },
    { id: 'gold', name: 'Solar Gold', color: '#ffc83d', cost: 450 },
    { id: 'red', name: 'Inferno Red', color: '#ff2e4c', cost: 450 },
    { id: 'blue', name: 'Ice Blue', color: '#3b82f6', cost: 400 },
  ];

  const SPOILER_STYLES = [
    { id: 'stock', name: 'Factory Wing', cost: 0 },
    { id: 'street', name: 'Street Wing', cost: 450 },
    { id: 'gt', name: 'GT Carbon Wing', cost: 900 },
  ];

  const UPGRADE_TIERS = {
    engine: {
      label: 'Engine & ECU',
      desc: '+Top Speed',
      costs: [0, 600, 1200, 2000],
    },
    turbo: {
      label: 'Twin Turbo & NOS',
      desc: '+Acceleration & Nitro',
      costs: [0, 550, 1100, 1900],
    },
    tires: {
      label: 'Drift Tires & Susp.',
      desc: '+Handling & Drift Control',
      costs: [0, 500, 1000, 1750],
    },
  };

  function defaultCarsMap() {
    return {
      r34: { paint: 'bayside', neon: 'none', spoiler: 'stock', engine: 0, turbo: 0, tires: 0 },
      rx7: { paint: 'crimson', neon: 'none', spoiler: 'stock', engine: 0, turbo: 0, tires: 0 },
      supra: { paint: 'orange', neon: 'none', spoiler: 'stock', engine: 0, turbo: 0, tires: 0 },
      mustang: { paint: 'stealth', neon: 'none', spoiler: 'stock', engine: 0, turbo: 0, tires: 0 },
      m3gtr: { paint: 'silver', neon: 'none', spoiler: 'stock', engine: 0, turbo: 0, tires: 0 },
      gallardo: { paint: 'gold', neon: 'none', spoiler: 'stock', engine: 0, turbo: 0, tires: 0 },
    };
  }

  function defaultProfile() {
    return {
      cash: 1500,
      rep: 0,
      unlockedCars: ['r34', 'rx7'],
      unlockedPaints: ['bayside', 'crimson', 'silver'],
      unlockedNeons: ['none'],
      unlockedSpoilers: ['stock'],
      cars: defaultCarsMap(),
    };
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProfile();
      const parsed = JSON.parse(raw);
      const def = defaultProfile();
      const mergedCars = defaultCarsMap();
      for (const k of Object.keys(mergedCars)) {
        if (parsed.cars && parsed.cars[k]) {
          mergedCars[k] = { ...mergedCars[k], ...parsed.cars[k] };
        }
      }
      const unlockedCars = Array.isArray(parsed.unlockedCars)
        ? Array.from(new Set(['r34', 'rx7', ...parsed.unlockedCars]))
        : def.unlockedCars;
      const unlockedPaints = Array.isArray(parsed.unlockedPaints)
        ? Array.from(new Set(['bayside', 'crimson', 'silver', ...parsed.unlockedPaints]))
        : def.unlockedPaints;
      return {
        ...def,
        ...parsed,
        unlockedCars,
        unlockedPaints,
        cars: mergedCars,
      };
    } catch {
      return defaultProfile();
    }
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getCarTuning(profile, carId) {
    const defCars = defaultCarsMap();
    const cfg = (profile.cars && profile.cars[carId]) || defCars.r34;
    const paint = PAINT_COLORS.find((p) => p.id === cfg.paint) || PAINT_COLORS[0];
    const neon = NEON_COLORS.find((n) => n.id === cfg.neon) || NEON_COLORS[0];
    const spoiler = SPOILER_STYLES.find((s) => s.id === cfg.spoiler) || SPOILER_STYLES[0];
    return {
      cfg,
      paintColor: paint.color,
      stripeColor: paint.stripe,
      neonColor: neon.color,
      spoilerId: spoiler.id,
      speedMult: 1 + (cfg.engine || 0) * 0.065,
      accelMult: 1 + (cfg.turbo || 0) * 0.08,
      nitroMult: 1 + (cfg.turbo || 0) * 0.12,
      handlingMult: 1 + (cfg.tires || 0) * 0.07,
    };
  }

  Object.assign(window.ApexDrift, {
    PAINT_COLORS,
    NEON_COLORS,
    SPOILER_STYLES,
    UPGRADE_TIERS,
    loadProfile,
    saveProfile,
    getCarTuning,
  });
})();
