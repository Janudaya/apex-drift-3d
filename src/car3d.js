(() => {
  'use strict';
  const { MeshBuilder, hexToRgb, projectOntoTrack } = window.ApexDrift;

  const CAR_MODELS = [
    {
      id: 'r34',
      shape: 'r34',
      name: 'Nissan Skyline GT-R R34',
      shortName: 'Skyline R34',
      subtitle: 'AWD JDM icon • Balanced grip & turbo pull',
      cost: 0,
      enginePitch: 1.0,
      color: '#0284c7',
      stripe: '#f8fafc',
      stats: { speed: 84, accel: 85, drift: 86 },
      maxSpeed: 72,
      accel: 55,
      turnSpeed: 2.38,
      grip: 7.3,
      driftGrip: 2.3,
    },
    {
      id: 'rx7',
      shape: 'rx7',
      name: 'Mazda RX-7 FD3S',
      shortName: 'Mazda RX-7',
      subtitle: 'Twin-rotor drift king • Ultra-agile slip',
      cost: 0,
      enginePitch: 1.2,
      color: '#ff2e4c',
      stripe: '#14171f',
      stats: { speed: 80, accel: 84, drift: 97 },
      maxSpeed: 70,
      accel: 56,
      turnSpeed: 2.6,
      grip: 6.1,
      driftGrip: 1.82,
    },
    {
      id: 'supra',
      shape: 'supra',
      name: 'Toyota Supra MK4',
      shortName: 'Supra MK4',
      subtitle: '2JZ twin-turbo highway legend • Huge boost',
      cost: 1200,
      enginePitch: 0.95,
      color: '#ff6b1a',
      stripe: '#141414',
      stats: { speed: 89, accel: 88, drift: 84 },
      maxSpeed: 75,
      accel: 58,
      turnSpeed: 2.32,
      grip: 7.1,
      driftGrip: 2.2,
    },
    {
      id: 'mustang',
      shape: 'mustang',
      name: 'Ford Mustang GT',
      shortName: 'Mustang GT',
      subtitle: 'V8 muscle brute • Heavy cop-ramming torque',
      cost: 1800,
      enginePitch: 0.72,
      color: '#1e2430',
      stripe: '#f8fafc',
      stats: { speed: 88, accel: 91, drift: 82 },
      maxSpeed: 74,
      accel: 61,
      turnSpeed: 2.25,
      grip: 7.0,
      driftGrip: 2.15,
    },
    {
      id: 'm3gtr',
      shape: 'm3gtr',
      name: 'BMW M3 GTR',
      shortName: 'BMW M3 GTR',
      subtitle: 'Most Wanted hero widebody • Razor-sharp',
      cost: 2800,
      enginePitch: 0.86,
      color: '#e2e8f0',
      stripe: '#1d4ed8',
      stats: { speed: 94, accel: 92, drift: 89 },
      maxSpeed: 78,
      accel: 63,
      turnSpeed: 2.48,
      grip: 7.9,
      driftGrip: 2.42,
    },
    {
      id: 'gallardo',
      shape: 'gallardo',
      name: 'Lamborghini Gallardo',
      shortName: 'Gallardo V10',
      subtitle: 'Italian V10 supercar • Blistering top speed',
      cost: 4500,
      enginePitch: 1.32,
      color: '#ffc83d',
      stripe: '#161922',
      stats: { speed: 99, accel: 96, drift: 85 },
      maxSpeed: 82,
      accel: 66,
      turnSpeed: 2.42,
      grip: 8.2,
      driftGrip: 2.48,
    },
  ];

  const POLICE_MODEL = {
    id: 'interceptor',
    name: 'PD Interceptor',
    color: '#111827',
    stripe: '#f8fafc',
    maxSpeed: 78,
    accel: 60,
    turnSpeed: 2.45,
    grip: 7.6,
    driftGrip: 2.5,
  };

  const TRAFFIC_MODELS = [
    { name: 'Taxi', color: '#eab308', stripe: '#1e293b', maxSpeed: 27, length: 4.1, width: 1.95, height: 1.35 },
    { name: 'Sedan', color: '#64748b', stripe: '#475569', maxSpeed: 30, length: 4.3, width: 1.95, height: 1.35 },
    { name: 'Coupe', color: '#3b82f6', stripe: '#1d4ed8', maxSpeed: 32, length: 4.1, width: 1.95, height: 1.25 },
    { name: 'Van', color: '#cbd5e1', stripe: '#94a3b8', maxSpeed: 25, length: 5.0, width: 2.2, height: 1.85 },
  ];

  const AI_PALETTES = [
    { name: 'Vortex', color: '#a855f7', stripe: '#f3e8ff' },
    { name: 'Razor', color: '#10b981', stripe: '#ecfdf5' },
    { name: 'Blaze', color: '#f97316', stripe: '#fff7ed' },
  ];

  function buildCarMesh(gl, { color, stripe, role = 'racer', shape = 'r34', spoilerId = 'stock', length = 4.4, width = 2.05, height = 1.25 }) {
    const solid = new MeshBuilder();
    const glass = new MeshBuilder();
    const glow = new MeshBuilder();

    const bodyCol = hexToRgb(color);
    const stripeCol = hexToRgb(stripe);
    const darkCol = [0.07, 0.08, 0.11];
    const carbonCol = [0.12, 0.14, 0.18];
    const glassCol = [0.06, 0.1, 0.18];
    const tireCol = [0.05, 0.06, 0.08];
    const rimCol = shape === 'gallardo' ? [0.85, 0.85, 0.88] : shape === 'mustang' ? [0.55, 0.58, 0.64] : [0.78, 0.84, 0.92];
    const chromeCol = [0.82, 0.86, 0.9];

    const isVan = height > 1.6;
    const isWedge = shape === 'gallardo';
    const isMuscle = shape === 'mustang';
    const scaleZ = length / 4.4;
    const scaleY = height / 1.25;

    // 12-sided cylindrical tires with metallic alloy rims + brake calipers
    const wx = width * 0.46;
    const wz = length * 0.31;
    const wheelR = isVan ? 0.39 : 0.36;
    for (const sx of [-wx, wx]) {
      for (const sz of [-wz, wz]) {
        solid.addWheelCylinder(sx, wheelR, sz, wheelR, 0.28, 12, tireCol, rimCol);
        if (!isVan) {
          solid.addBox(sx + (sx > 0 ? 0.04 : -0.04), wheelR + 0.05, sz - 0.08, 0.14, 0.14, 0.14, [0.9, 0.12, 0.18]);
          solid.addBox(sx, wheelR + 0.28, sz, 0.24, 0.08, 0.72, darkCol);
        }
      }
    }

    if (isVan) {
      const vanProfile = [
        { y: 0.28, z: 2.3 * scaleZ, wScale: 0.94 },
        { y: 0.95, z: 2.25 * scaleZ, wScale: 0.92 },
        { y: 1.78, z: 1.5 * scaleZ, wScale: 0.84 },
        { y: 1.84, z: -2.15 * scaleZ, wScale: 0.84 },
        { y: 0.85, z: -2.3 * scaleZ, wScale: 0.94 },
        { y: 0.28, z: -2.25 * scaleZ, wScale: 0.96 },
      ];
      solid.addLoftedBody(vanProfile, width * 0.96, bodyCol);
      glass.addTaperedBox(0, 1.38, 1.85 * scaleZ, width * 0.82, width * 0.78, 0.48, 0.55, 0.42, glassCol);
    } else {
      // Sculpted silhouette per real car class
      const lowerProfile = isWedge
        ? [
            { y: 0.18, z: 2.28 * scaleZ, wScale: 0.92 },
            { y: 0.4, z: 2.2 * scaleZ, wScale: 0.93 },
            { y: 0.66, z: 1.15 * scaleZ, wScale: 1.0 },
            { y: 0.76, z: -1.55 * scaleZ, wScale: 1.02 },
            { y: 0.72, z: -2.22 * scaleZ, wScale: 0.96 },
            { y: 0.3, z: -2.26 * scaleZ, wScale: 0.96 },
            { y: 0.2, z: -2.08 * scaleZ, wScale: 0.94 },
          ]
        : isMuscle
        ? [
            { y: 0.24, z: 2.24 * scaleZ, wScale: 0.97 },
            { y: 0.62, z: 2.22 * scaleZ, wScale: 0.96 },
            { y: 0.82, z: 1.2 * scaleZ, wScale: 0.99 },
            { y: 0.84, z: 0.5 * scaleZ, wScale: 1.0 },
            { y: 0.88, z: -1.35 * scaleZ, wScale: 1.01 },
            { y: 0.8, z: -2.2 * scaleZ, wScale: 0.97 },
            { y: 0.36, z: -2.24 * scaleZ, wScale: 0.97 },
            { y: 0.24, z: -2.1 * scaleZ, wScale: 0.95 },
          ]
        : [
            { y: 0.22, z: 2.24 * scaleZ, wScale: 0.95 },
            { y: 0.48, z: 2.18 * scaleZ, wScale: 0.94 },
            { y: 0.72, z: 1.25 * scaleZ, wScale: 0.98 },
            { y: 0.78, z: 0.55 * scaleZ, wScale: 1.0 },
            { y: 0.82, z: -1.35 * scaleZ, wScale: 1.0 },
            { y: 0.76, z: -2.18 * scaleZ, wScale: 0.95 },
            { y: 0.34, z: -2.24 * scaleZ, wScale: 0.96 },
            { y: 0.22, z: -2.1 * scaleZ, wScale: 0.94 },
          ];

      if (role === 'police') {
        solid.addLoftedBody(lowerProfile, width * 0.96, darkCol);
        solid.addBox(0, 0.54, 0.0, width * 0.97, 0.46, length * 0.42, [0.95, 0.97, 1.0]);
        solid.addBox(0, 0.42, length * 0.51, width * 0.62, 0.26, 0.14, carbonCol);
      } else {
        solid.addLoftedBody(lowerProfile, width * 0.96, bodyCol);

        // Signature model-specific liveries & hood features
        if (shape === 'm3gtr') {
          // Iconic Most Wanted blue side & hood stripes
          solid.addBox(-width * 0.485, 0.54, -0.1, 0.04, 0.26, length * 0.88, stripeCol);
          solid.addBox(width * 0.485, 0.54, -0.1, 0.04, 0.26, length * 0.88, stripeCol);
          solid.addBox(-0.34, 0.77, 1.1 * scaleZ, 0.24, 0.04, 1.5 * scaleZ, stripeCol);
          solid.addBox(0.34, 0.77, 1.1 * scaleZ, 0.24, 0.04, 1.5 * scaleZ, stripeCol);
          // Hood vents
          solid.addBox(0, 0.79, 1.2 * scaleZ, 0.55, 0.05, 0.45, carbonCol);
        } else if (shape === 'mustang') {
          // Twin muscle stripes + raised power-dome hood scoop
          solid.addBox(-0.22, 0.85, 0.95 * scaleZ, 0.22, 0.08, 1.5 * scaleZ, stripeCol);
          solid.addBox(0.22, 0.85, 0.95 * scaleZ, 0.22, 0.08, 1.5 * scaleZ, stripeCol);
          solid.addBox(0, 0.87, 1.1 * scaleZ, 0.62, 0.1, 0.85, bodyCol);
          solid.addBox(-0.22, 0.84, -1.75 * scaleZ, 0.22, 0.04, 0.78 * scaleZ, stripeCol);
          solid.addBox(0.22, 0.84, -1.75 * scaleZ, 0.22, 0.04, 0.78 * scaleZ, stripeCol);
        } else if (shape === 'r34') {
          // Silver intercooler + hood scoop
          solid.addBox(0, 0.36, length * 0.505, width * 0.55, 0.2, 0.06, chromeCol);
          solid.addBox(0, 0.76, 1.35 * scaleZ, 0.46, 0.04, 0.35, carbonCol);
        } else if (shape === 'gallardo') {
          // Mid-engine rear louvered glass deck
          solid.addBox(0, 0.79, -1.25 * scaleZ, width * 0.62, 0.05, 1.1 * scaleZ, carbonCol);
        } else {
          solid.addBox(0, 0.78, 1.35 * scaleZ, 0.28, 0.03, 1.4 * scaleZ, stripeCol);
        }
      }

      // Flared side skirts, front splitter, mirrors, diffuser & exhausts
      solid.addBox(0, 0.22, 0, width * 1.02, 0.08, length * 0.98, carbonCol);
      solid.addBox(-width * 0.54, 0.84, 0.48 * scaleZ, 0.24, 0.11, 0.16, role === 'police' ? darkCol : bodyCol);
      solid.addBox(width * 0.54, 0.84, 0.48 * scaleZ, 0.24, 0.11, 0.16, role === 'police' ? darkCol : bodyCol);

      if (shape !== 'r34') {
        solid.addBox(0, 0.38, length * 0.505, width * 0.6, 0.18, 0.06, [0.04, 0.05, 0.07]);
      }

      // Exhausts (single big JDM cannon for Supra/RX7, quad for Gallardo/M3, dual for others)
      if (shape === 'supra' || shape === 'rx7') {
        solid.addBox(width * 0.3, 0.3, -length * 0.51, 0.22, 0.16, 0.18, chromeCol);
      } else if (shape === 'gallardo' || shape === 'm3gtr') {
        for (const ex of [-0.34, -0.2, 0.2, 0.34]) {
          solid.addBox(width * ex, 0.3, -length * 0.51, 0.11, 0.1, 0.16, chromeCol);
        }
      } else {
        solid.addBox(-width * 0.26, 0.3, -length * 0.51, 0.16, 0.12, 0.16, chromeCol);
        solid.addBox(width * 0.26, 0.3, -length * 0.51, 0.16, 0.12, 0.16, chromeCol);
      }

      for (const fxPos of [-0.28, -0.1, 0.1, 0.28]) {
        solid.addBox(fxPos, 0.27, -length * 0.49, 0.04, 0.14, 0.18, carbonCol);
      }
      glow.addBox(0, 0.46, -length * 0.505, 0.48, 0.14, 0.03, [0.92, 0.96, 1.0], 1, true);

      // Cabin Canopy (cab-forward for Gallardo, muscular fastback for Supra/Mustang/RX7)
      const cabinProfile = isWedge
        ? [
            { y: 0.64, z: 1.2 * scaleZ, wScale: 0.96 },
            { y: 1.06 * scaleY, z: 0.25 * scaleZ, wScale: 0.8 },
            { y: 1.08 * scaleY, z: -0.45 * scaleZ, wScale: 0.8 },
            { y: 0.74, z: -1.1 * scaleZ, wScale: 0.94 },
          ]
        : [
            { y: 0.7, z: 0.82 * scaleZ, wScale: 0.98 },
            { y: 1.16 * scaleY, z: 0.12 * scaleZ, wScale: 0.82 },
            { y: 1.18 * scaleY, z: -0.58 * scaleZ, wScale: 0.82 },
            { y: 0.78, z: -1.55 * scaleZ, wScale: 0.95 },
          ];
      glass.addLoftedBody(cabinProfile, width * 0.74, glassCol);
      solid.addBox(0, (isWedge ? 1.08 : 1.18) * scaleY, (isWedge ? -0.1 : -0.24) * scaleZ, width * 0.58, 0.05, 0.72 * scaleZ, role === 'police' ? [0.95, 0.97, 1.0] : bodyCol);
    }

    // Taxi roof sign
    if (role === 'traffic' && color === '#eab308') {
      glow.addBox(0, 1.28, -0.2, 0.58, 0.16, 0.24, [1, 0.92, 0.3], 1, true);
    }

    // Signature Factory Wings & Custom Spoilers
    if (role === 'racer') {
      if (spoilerId === 'gt') {
        solid.addBox(0, 1.16, -length * 0.48, width * 1.08, 0.06, 0.36, carbonCol);
        solid.addBox(-width * 0.32, 0.94, -length * 0.48, 0.06, 0.42, 0.18, carbonCol);
        solid.addBox(width * 0.32, 0.94, -length * 0.48, 0.06, 0.42, 0.18, carbonCol);
        solid.addBox(-width * 0.54, 1.16, -length * 0.48, 0.05, 0.22, 0.4, bodyCol);
        solid.addBox(width * 0.54, 1.16, -length * 0.48, 0.05, 0.22, 0.4, bodyCol);
      } else if (spoilerId === 'street' || shape === 'r34' || shape === 'supra' || shape === 'm3gtr') {
        const wingY = shape === 'supra' ? 1.06 : shape === 'm3gtr' ? 1.12 : 0.98;
        const wingCol = shape === 'm3gtr' ? carbonCol : bodyCol;
        solid.addBox(0, wingY, -length * 0.46, width * 0.94, 0.06, 0.28, wingCol);
        solid.addBox(-width * 0.42, wingY - 0.14, -length * 0.46, 0.08, 0.28, 0.22, wingCol);
        solid.addBox(width * 0.42, wingY - 0.14, -length * 0.46, 0.08, 0.28, 0.22, wingCol);
      }
    }

    // LED Headlights
    glow.addBox(-width * 0.32, 0.48, length * 0.495, 0.42, 0.11, 0.06, [0.95, 0.98, 1.0], 1, true);
    glow.addBox(width * 0.32, 0.48, length * 0.495, 0.42, 0.11, 0.06, [0.95, 0.98, 1.0], 1, true);

    // Signature Real-Car Taillights!
    if (shape === 'r34') {
      // Iconic Skyline twin round quad taillights
      for (const tx of [-0.36, -0.21, 0.21, 0.36]) {
        glow.addBox(width * tx, 0.58, -length * 0.495, 0.18, 0.15, 0.06, [1.0, 0.06, 0.14], 1, true);
      }
    } else if (shape === 'mustang') {
      // Iconic Mustang tri-bar sequential vertical taillights
      for (const side of [-1, 1]) {
        for (const bar of [0.22, 0.31, 0.4]) {
          glow.addBox(width * side * bar, 0.62, -length * 0.495, 0.09, 0.22, 0.06, [1.0, 0.06, 0.14], 1, true);
        }
      }
    } else if (shape === 'rx7') {
      // Iconic RX-7 full-width horizontal smoked tail light bar
      glow.addBox(0, 0.58, -length * 0.495, width * 0.84, 0.12, 0.06, [1.0, 0.06, 0.16], 1, true);
    } else {
      glow.addBox(-width * 0.31, 0.58, -length * 0.495, 0.48, 0.12, 0.06, [1.0, 0.08, 0.18], 1, true);
      glow.addBox(width * 0.31, 0.58, -length * 0.495, 0.48, 0.12, 0.06, [1.0, 0.08, 0.18], 1, true);
    }

    return {
      solid: solid.build(gl),
      glass: glass.build(gl),
      glow: glow.build(gl),
    };
  }

  class Car3D {
    constructor({
      x,
      y = 0,
      z,
      yaw,
      model,
      isPlayer = false,
      role = 'racer',
      name = 'Player',
      colorOverride = null,
      stripeOverride = null,
      neonColor = null,
      spoilerId = 'stock',
      tuning = null,
      aiSkill = 1,
      aiLaneOffset = 0,
      trafficDir = 1,
      isRoadblock = false,
    }) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.vx = 0;
      this.vz = 0;
      this.yaw = yaw;
      this.pitch = 0;
      this.roll = 0;
      this.steerVisual = 0;

      this.model = model;
      this.isPlayer = isPlayer;
      this.role = role;
      this.name = name;
      this.color = colorOverride || model.color;
      this.stripe = stripeOverride || model.stripe;
      this.neonColor = neonColor;
      this.spoilerId = spoilerId;

      this.speedMult = tuning ? tuning.speedMult : 1;
      this.accelMult = tuning ? tuning.accelMult : 1;
      this.nitroMult = tuning ? tuning.nitroMult : 1;
      this.handlingMult = tuning ? tuning.handlingMult : 1;

      this.width = model.width || 2.05;
      this.length = model.length || 4.4;
      this.height = model.height || 1.25;
      this.radius = 1.75;

      this.nitro = 100;
      this.nitroActive = false;
      this.padBoostTimer = 0;
      this.speedbreaker = 100;
      this.speedbreakerActive = false;

      this.isDrifting = false;
      this.isBraking = false;
      this.driftIntensity = 0;
      this.currentDriftPoints = 0;
      this.driftMultiplier = 1.0;
      this.driftComboTimer = 0;
      this.totalDriftScore = 0;

      this.trackIndex = 0;
      this.lastProgress = 0;
      this.checkpointMask = 0;
      this.lap = 1;
      this.finished = false;
      this.finishTime = 0;
      this.totalProgress = 0;
      this.wrongWay = false;
      this.offTrack = false;

      this.aiSkill = aiSkill;
      this.aiLaneOffset = aiLaneOffset;
      this.aiNitroCooldown = 1.5;
      this.trafficDir = trafficDir;
      this.isRoadblock = isRoadblock;
      this.disabledTimer = 0;
      this.nearMissCooldown = 0;

      this.prevRearLeft = null;
      this.prevRearRight = null;
      this.mesh = null;
    }

    getSpeed() {
      return Math.hypot(this.vx, this.vz);
    }

    getRearWheelPositions() {
      const fx = Math.sin(this.yaw);
      const fz = Math.cos(this.yaw);
      const rx = -Math.cos(this.yaw);
      const rz = Math.sin(this.yaw);
      const back = -1.45;
      const halfW = 0.85;
      return {
        left: { x: this.x + fx * back - rx * halfW, y: this.y + 0.08, z: this.z + fz * back - rz * halfW },
        right: { x: this.x + fx * back + rx * halfW, y: this.y + 0.08, z: this.z + fz * back + rz * halfW },
      };
    }

    update(dt, input, track, callbacks = {}) {
      if (this.nearMissCooldown > 0) this.nearMissCooldown = Math.max(0, this.nearMissCooldown - dt);

      if (this.disabledTimer > 0) {
        this.disabledTimer = Math.max(0, this.disabledTimer - dt);
        this.vx *= Math.exp(-2.8 * dt);
        this.vz *= Math.exp(-2.8 * dt);
        this.x += this.vx * dt;
        this.z += this.vz * dt;
        this.yaw += dt * 3.0;
        const proj = projectOntoTrack(track, this.x, this.z, this.trackIndex);
        this.trackIndex = proj.index;
        this.y += (proj.y - this.y) * Math.min(1, dt * 15);
        return;
      }

      // Forward (sin(yaw), cos(yaw)) & screen-Right (-cos(yaw), sin(yaw))
      const fx = Math.sin(this.yaw);
      const fz = Math.cos(this.yaw);
      const rx = -Math.cos(this.yaw);
      const rz = Math.sin(this.yaw);

      let vForward = this.vx * fx + this.vz * fz;
      let vLateral = this.vx * rx + this.vz * rz;

      const proj = projectOntoTrack(track, this.x, this.z, this.trackIndex);
      this.trackIndex = proj.index;
      const halfRoad = track.roadWidth * 0.5;
      this.offTrack = proj.dist > halfRoad + 0.8;

      const dirDot = fx * proj.tx + fz * proj.tz;
      this.wrongWay = this.role === 'racer' && dirDot < -0.35 && Math.abs(vForward) > 8;

      // Boost pads
      if (this.padBoostTimer > 0) this.padBoostTimer = Math.max(0, this.padBoostTimer - dt);
      if (this.role !== 'traffic') {
        for (const pad of track.boostPads) {
          if (Math.hypot(this.x - pad.x, this.z - pad.z) < pad.radius) {
            if (this.padBoostTimer < 0.4) {
              this.padBoostTimer = 0.9;
              if (this.isPlayer && callbacks.onBoostPad) callbacks.onBoostPad();
            }
          }
        }
      }

      // Nitro
      const wantsNitro = input.nitro && this.nitro > 4 && !this.finished;
      if (wantsNitro && input.throttle > 0) {
        this.nitroActive = true;
        this.nitro = Math.max(0, this.nitro - (32 / this.nitroMult) * dt);
      } else {
        this.nitroActive = false;
        this.nitro = Math.min(100, this.nitro + 4.0 * dt);
      }

      const boostMult = this.nitroActive ? 1.3 : this.padBoostTimer > 0 ? 1.34 : 1.0;
      const surfaceMult = this.offTrack ? 0.72 : 1.0;
      const skillMult = this.isPlayer ? 1.0 : this.aiSkill;

      const baseMax = this.model.maxSpeed * this.speedMult;
      const baseAccel = (this.model.accel || 38) * this.accelMult;
      const maxSpd = baseMax * boostMult * surfaceMult * skillMult;
      const accelForce = baseAccel * boostMult * (this.offTrack ? 0.75 : 1.0) * skillMult;

      this.isBraking = input.throttle < 0 || input.handbrake;
      if (input.throttle > 0) {
        vForward += accelForce * input.throttle * dt;
      } else if (input.throttle < 0) {
        if (vForward > 3) vForward -= accelForce * 1.55 * dt;
        else vForward += accelForce * 0.52 * input.throttle * dt;
      } else {
        vForward *= Math.exp(-1.2 * dt);
      }

      vForward = Math.min(maxSpd, Math.max(-maxSpd * 0.38, vForward));

      const speedNorm = Math.min(1, Math.abs(vForward) / 26);
      const reverseSign = vForward >= -1 ? 1 : -1;
      const driftingInput = input.handbrake && Math.abs(vForward) > 13;

      const baseTurn = (this.model.turnSpeed || 2.2) * this.handlingMult * (this.speedbreakerActive ? 1.35 : 1.0);
      const turnRate =
        baseTurn *
        (driftingInput ? 1.24 : 1.0) *
        (0.32 + 0.68 * speedNorm) *
        reverseSign;

      // steer = +1 (Right) decreases yaw toward screen-right (-X)
      this.yaw -= input.steer * turnRate * dt;
      this.steerVisual += (input.steer * 0.4 - this.steerVisual) * Math.min(1, dt * 12);

      const baseGrip = (this.model.grip || 7.2) * this.handlingMult * (this.speedbreakerActive ? 1.45 : 1.0);
      const baseDriftGrip = this.model.driftGrip || 2.3;
      const targetGrip = driftingInput ? baseDriftGrip : baseGrip;
      const effectiveGrip = this.offTrack ? targetGrip * 0.75 : targetGrip;
      vLateral *= Math.exp(-effectiveGrip * dt);

      if (driftingInput) vForward *= Math.exp(-0.38 * dt);

      const nfx = Math.sin(this.yaw);
      const nfz = Math.cos(this.yaw);
      const nrx = -Math.cos(this.yaw);
      const nrz = Math.sin(this.yaw);

      this.vx = vForward * nfx + vLateral * nrx;
      this.vz = vForward * nfz + vLateral * nrz;

      this.x += this.vx * dt;
      this.z += this.vz * dt;

      // Guardrail boundary
      const postProj = projectOntoTrack(track, this.x, this.z, this.trackIndex);
      this.trackIndex = postProj.index;
      this.y += (postProj.y - this.y) * Math.min(1, dt * 18);
      const targetPitch = postProj.pitch * dirDot;
      this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);
      const targetRoll = -this.steerVisual * 0.16 * speedNorm;
      this.roll += (targetRoll - this.roll) * Math.min(1, dt * 10);

      const maxOffset = halfRoad + 0.4;
      if (postProj.dist > maxOffset) {
        const sign = postProj.signedOffset >= 0 ? 1 : -1;
        this.x = postProj.closestX + postProj.rx * sign * maxOffset;
        this.z = postProj.closestZ + postProj.rz * sign * maxOffset;
        const vn = this.vx * postProj.rx + this.vz * postProj.rz;
        if (vn * sign > 0) {
          this.vx -= postProj.rx * vn * 1.35;
          this.vz -= postProj.rz * vn * 1.35;
          this.vx *= 0.84;
          this.vz *= 0.84;
          if (this.isPlayer && callbacks.onBump) callbacks.onBump(0.55, this.x, this.y + 0.6, this.z);
        }
      }

      // Drift & Scoring
      const slipSpeed = Math.abs(vLateral);
      const speed = this.getSpeed();
      this.isDrifting = this.role !== 'traffic' && slipSpeed > 8.5 && speed > 16 && !this.offTrack;
      this.driftIntensity = this.isDrifting ? Math.min(1, (slipSpeed - 7) / 22) : 0;

      if (this.isPlayer && this.isDrifting && !this.finished) {
        const pts = (slipSpeed * 3.5 + speed * 0.8) * dt;
        this.currentDriftPoints += pts;
        this.driftComboTimer = 1.15;
        this.driftMultiplier = Math.min(5.0, 1.0 + Math.floor(this.currentDriftPoints / 180) * 0.5);
        this.nitro = Math.min(100, this.nitro + 12 * this.driftIntensity * dt);
        this.speedbreaker = Math.min(100, this.speedbreaker + 8 * this.driftIntensity * dt);
      } else if (this.isPlayer && this.driftComboTimer > 0) {
        this.driftComboTimer -= dt;
        if (this.driftComboTimer <= 0 && this.currentDriftPoints > 0) {
          const banked = Math.round(this.currentDriftPoints * this.driftMultiplier);
          this.totalDriftScore += banked;
          if (callbacks.onDriftBanked) callbacks.onDriftBanked(banked);
          this.currentDriftPoints = 0;
          this.driftMultiplier = 1.0;
        }
      }

      // Skidmarks, Smoke & NOS Flames
      const wheels = this.getRearWheelPositions();
      if (this.role !== 'traffic' && (this.isDrifting || (this.offTrack && speed > 18)) && this.prevRearLeft && this.prevRearRight) {
        if (callbacks.onSkid) {
          callbacks.onSkid(this.prevRearLeft, wheels.left, this.prevRearRight, wheels.right);
        }
        if (callbacks.onSmoke && Math.random() < 0.7) {
          callbacks.onSmoke(wheels.left.x, wheels.left.y + 0.25, wheels.left.z);
          callbacks.onSmoke(wheels.right.x, wheels.right.y + 0.25, wheels.right.z);
        }
      }
      this.prevRearLeft = wheels.left;
      this.prevRearRight = wheels.right;

      if ((this.nitroActive || this.padBoostTimer > 0) && callbacks.onFlame) {
        callbacks.onFlame(this.x - nfx * 2.35, this.y + 0.45, this.z - nfz * 2.35, this.yaw);
      }

      // Lap progression
      if (this.role === 'racer') {
        const prog = postProj.progress;
        const sector = Math.min(3, Math.floor(prog * 4));
        if (sector === 0 && this.lastProgress > 0.78 && (this.checkpointMask & 0b1110) === 0b1110) {
          this.checkpointMask = 1;
          if (callbacks.onLapComplete) callbacks.onLapComplete(this);
        } else if (sector === 0 || (this.checkpointMask & (1 << (sector - 1))) !== 0) {
          this.checkpointMask |= 1 << sector;
        }
        this.lastProgress = prog;
        this.totalProgress = (this.lap - 1) + prog;
      }
    }

    computeAIInput(dt, track, allCars) {
      const samples = track.samples;
      const len = samples.length;
      const speed = this.getSpeed();
      const lookAhead = Math.round(7 + (speed / 70) * 12);
      const targetIdx = (this.trackIndex + lookAhead) % len;
      const targetSmp = samples[targetIdx];

      let dynamicOffset = this.aiLaneOffset * (track.roadWidth * 0.28);
      for (const other of allCars) {
        if (other === this) continue;
        const dx = other.x - this.x;
        const dz = other.z - this.z;
        const d = Math.hypot(dx, dz);
        if (d < 9 && d > 0.2) {
          const projOther = dx * targetSmp.rx + dz * targetSmp.rz;
          dynamicOffset += projOther > 0 ? -4.2 : 4.2;
        }
      }
      dynamicOffset = Math.max(-track.roadWidth * 0.36, Math.min(track.roadWidth * 0.36, dynamicOffset));

      const tx = targetSmp.x + targetSmp.rx * dynamicOffset;
      const tz = targetSmp.z + targetSmp.rz * dynamicOffset;

      const desiredYaw = Math.atan2(tx - this.x, tz - this.z);
      let diff = desiredYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const steer = Math.max(-1, Math.min(1, -diff * 2.4));
      const absDiff = Math.abs(diff);

      let throttle = 1.0;
      let handbrake = false;
      if (absDiff > 0.72 && speed > 36) {
        throttle = 0.65;
        handbrake = true;
      } else if (absDiff > 0.45 && speed > 50) {
        throttle = 0.85;
      }

      this.aiNitroCooldown -= dt;
      let nitro = false;
      if (absDiff < 0.16 && this.nitro > 45 && this.aiNitroCooldown <= 0 && !this.offTrack) {
        nitro = true;
        if (this.nitro < 15) this.aiNitroCooldown = 4.5;
      }

      return { throttle, steer, handbrake, nitro };
    }

    computePoliceInput(dt, track, playerCar, heatLevel) {
      if (this.isRoadblock) {
        return { throttle: 0, steer: 0, handbrake: true, nitro: false };
      }

      const distToPlayer = Math.hypot(playerCar.x - this.x, playerCar.z - this.z);
      let tx, tz;

      if (distToPlayer < 26) {
        tx = playerCar.x + playerCar.vx * 0.25;
        tz = playerCar.z + playerCar.vz * 0.25;
      } else {
        const samples = track.samples;
        const len = samples.length;
        const targetIdx = (this.trackIndex + 10) % len;
        const smp = samples[targetIdx];
        tx = smp.x + smp.rx * this.aiLaneOffset * 4;
        tz = smp.z + smp.rz * this.aiLaneOffset * 4;
      }

      const desiredYaw = Math.atan2(tx - this.x, tz - this.z);
      let diff = desiredYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const steer = Math.max(-1, Math.min(1, -diff * 2.7));
      const speed = this.getSpeed();
      const absDiff = Math.abs(diff);
      const throttle = absDiff > 0.8 && speed > 34 ? 0.6 : 1.0;
      const nitro = distToPlayer > 28 && absDiff < 0.2 && this.nitro > 35 && heatLevel >= 2;

      return { throttle, steer, handbrake: absDiff > 0.9 && speed > 36, nitro };
    }

    computeTrafficInput(track) {
      const samples = track.samples;
      const len = samples.length;
      const step = this.trafficDir >= 0 ? 7 : -7;
      const targetIdx = (this.trackIndex + step + len) % len;
      const smp = samples[targetIdx];
      const offset = this.aiLaneOffset * (track.roadWidth * 0.28);
      const tx = smp.x + smp.rx * offset;
      const tz = smp.z + smp.rz * offset;

      const desiredYaw = Math.atan2(tx - this.x, tz - this.z);
      let diff = desiredYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      return {
        throttle: 0.72,
        steer: Math.max(-1, Math.min(1, -diff * 2.2)),
        handbrake: false,
        nitro: false,
      };
    }
  }

  function resolveCarCollisions(cars, callbacks = {}) {
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = a.radius + b.radius;

        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;

          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          const rvx = b.vx - a.vx;
          const rvz = b.vz - a.vz;
          const velAlongNormal = rvx * nx + rvz * nz;

          if (velAlongNormal < 0) {
            const impulse = -velAlongNormal * 0.75;
            a.vx -= nx * impulse;
            a.vz -= nz * impulse;
            b.vx += nx * impulse;
            b.vz += nz * impulse;

            const impact = Math.abs(velAlongNormal);
            if ((a.isPlayer || b.isPlayer) && impact > 7) {
              const other = a.isPlayer ? b : a;
              const player = a.isPlayer ? a : b;
              if (callbacks.onBump) {
                callbacks.onBump(Math.min(1, impact / 40), (a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + 0.6, (a.z + b.z) * 0.5);
              }

              if (
                other.role === 'police' &&
                other.disabledTimer <= 0 &&
                (player.getSpeed() > 36 || player.nitroActive || impact > 24)
              ) {
                other.disabledTimer = 6.0;
                other.isRoadblock = false;
                if (callbacks.onCopTakedown) callbacks.onCopTakedown(other);
              }
            }
          }
        }
      }
    }
  }

  Object.assign(window.ApexDrift, {
    CAR_MODELS,
    POLICE_MODEL,
    TRAFFIC_MODELS,
    AI_PALETTES,
    buildCarMesh,
    Car3D,
    resolveCarCollisions,
  });
})();
