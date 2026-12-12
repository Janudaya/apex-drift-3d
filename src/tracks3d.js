(() => {
  'use strict';
  const { MeshBuilder, hexToRgb } = window.ApexDrift;

  function catmullRom3(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    const calc = (a, b, c, d) =>
      0.5 *
      (2 * b +
        (-a + c) * t +
        (2 * a - 5 * b + 4 * c - d) * t2 +
        (-a + 3 * b - 3 * c + d) * t3);
    return {
      x: calc(p0.x, p1.x, p2.x, p3.x),
      y: calc(p0.y, p1.y, p2.y, p3.y),
      z: calc(p0.z, p1.z, p2.z, p3.z),
    };
  }

  function buildTrack3D(def) {
    const pts = def.controlPoints;
    const n = pts.length;
    const subSteps = 22;
    const raw = [];

    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let s = 0; s < subSteps; s++) {
        raw.push(catmullRom3(p0, p1, p2, p3, s / subSteps));
      }
    }

    const samples = [];
    let totalLength = 0;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

    for (let i = 0; i < raw.length; i++) {
      const prev = raw[(i - 1 + raw.length) % raw.length];
      const curr = raw[i];
      const next = raw[(i + 1) % raw.length];

      if (i > 0) {
        totalLength += Math.hypot(curr.x - prev.x, curr.y - prev.y, curr.z - prev.z);
      }

      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const dz = next.z - prev.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      const tx = dx / len;
      const ty = dy / len;
      const tz = dz / len;

      const hLen = Math.hypot(tx, tz) || 1;
      const rx = -tz / hLen;
      const rz = tx / hLen;
      const yaw = Math.atan2(tx, tz);
      const pitch = Math.atan2(ty, hLen);

      samples.push({ x: curr.x, y: curr.y, z: curr.z, tx, ty, tz, rx, rz, yaw, pitch, s: totalLength });
      if (curr.x < minX) minX = curr.x;
      if (curr.x > maxX) maxX = curr.x;
      if (curr.z < minZ) minZ = curr.z;
      if (curr.z > maxZ) maxZ = curr.z;
    }

    const last = raw[raw.length - 1];
    const first = raw[0];
    totalLength += Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z);

    const boostPads = (def.boostIndices || []).map((b) => {
      const idx = Math.floor(b.ratio * samples.length) % samples.length;
      const smp = samples[idx];
      const offset = (b.lane || 0) * (def.roadWidth * 0.25);
      return {
        index: idx,
        x: smp.x + smp.rx * offset,
        y: smp.y,
        z: smp.z + smp.rz * offset,
        yaw: smp.yaw,
        radius: 3.8,
      };
    });

    return {
      ...def,
      samples,
      totalLength,
      bounds: { minX, maxX, minZ, maxZ },
      boostPads,
      meshes: null,
    };
  }

  function buildTrackMeshes(gl, track) {
    if (track.meshes) return track.meshes;

    const road = new MeshBuilder();
    const city = new MeshBuilder();
    const solid = new MeshBuilder();
    const glow = new MeshBuilder();

    const { samples, roadWidth, palette } = track;
    const halfW = roadWidth * 0.5;
    const curbW = 1.25;
    const len = samples.length;

    const curbARgb = hexToRgb(palette.curbA);
    const curbBRgb = hexToRgb(palette.curbB);
    const lineRgb = hexToRgb(palette.centerLine);
    const neonARgb = hexToRgb(palette.neonA);
    const neonBRgb = hexToRgb(palette.neonB);
    const groundRgb = hexToRgb(palette.ground);
    const bldgARgb = hexToRgb(palette.buildingA);
    const bldgBRgb = hexToRgb(palette.buildingB);
    const lampRgb = hexToRgb(palette.lampPole);
    const railRgb = [0.42, 0.48, 0.56];

    // Dark night ground
    const gx0 = track.bounds.minX - 420;
    const gx1 = track.bounds.maxX + 420;
    const gz0 = track.bounds.minZ - 420;
    const gz1 = track.bounds.maxZ + 420;
    solid.addQuad([gx0, -4.5, gz1], [gx1, -4.5, gz1], [gx1, -4.5, gz0], [gx0, -4.5, gz0], groundRgb, 1, [0, 1, 0]);

    for (let i = 0; i < len; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % len];
      const v0 = i * 0.55;
      const v1 = (i + 1) * 0.55;

      // Textured Wet Asphalt Ribbon
      const al = [a.x - a.rx * halfW, a.y, a.z - a.rz * halfW];
      const ar = [a.x + a.rx * halfW, a.y, a.z + a.rz * halfW];
      const br = [b.x + b.rx * halfW, b.y, b.z + b.rz * halfW];
      const bl = [b.x - b.rx * halfW, b.y, b.z - b.rz * halfW];
      road.addQuad(al, ar, br, bl, [1, 1, 1], 1, [0, 1, 0], [
        [0, v0],
        [1, v0],
        [1, v1],
        [0, v1],
      ]);

      // Concrete bridge deck & side walls
      const edgeOff = halfW + curbW;
      const wallTop = 0.85;
      solid.addQuad(
        [a.x - a.rx * edgeOff, a.y - 4.6, a.z - a.rz * edgeOff],
        [a.x - a.rx * edgeOff, a.y + wallTop, a.z - a.rz * edgeOff],
        [b.x - b.rx * edgeOff, b.y + wallTop, b.z - b.rz * edgeOff],
        [b.x - b.rx * edgeOff, b.y - 4.6, b.z - b.rz * edgeOff],
        railRgb, 1
      );
      solid.addQuad(
        [a.x + a.rx * edgeOff, a.y + wallTop, a.z + a.rz * edgeOff],
        [a.x + a.rx * edgeOff, a.y - 4.6, a.z + a.rz * edgeOff],
        [b.x + b.rx * edgeOff, b.y - 4.6, b.z + b.rz * edgeOff],
        [b.x + b.rx * edgeOff, b.y + wallTop, b.z + b.rz * edgeOff],
        railRgb, 1
      );

      // Alternating racing curbs
      const curbCol = Math.floor(i / 2) % 2 === 0 ? curbARgb : curbBRgb;
      solid.addQuad(
        [a.x - a.rx * edgeOff, a.y + 0.08, a.z - a.rz * edgeOff],
        [a.x - a.rx * halfW, a.y + 0.03, a.z - a.rz * halfW],
        [b.x - b.rx * halfW, b.y + 0.03, b.z - b.rz * halfW],
        [b.x - b.rx * edgeOff, b.y + 0.08, b.z - b.rz * edgeOff],
        curbCol, 1, [0, 1, 0]
      );
      solid.addQuad(
        [a.x + a.rx * halfW, a.y + 0.03, a.z + a.rz * halfW],
        [a.x + a.rx * edgeOff, a.y + 0.08, a.z + a.rz * edgeOff],
        [b.x + b.rx * edgeOff, b.y + 0.08, b.z + b.rz * edgeOff],
        [b.x + b.rx * halfW, b.y + 0.03, b.z + b.rz * halfW],
        curbCol, 1, [0, 1, 0]
      );

      // Crisp Guardrail Reflector Strips
      if (i % 2 === 0) {
        const edgeCol = i % 4 === 0 ? neonARgb : neonBRgb;
        glow.addQuad(
          [a.x - a.rx * (edgeOff - 0.05), a.y + 0.55, a.z - a.rz * (edgeOff - 0.05)],
          [a.x - a.rx * (edgeOff - 0.05), a.y + 0.72, a.z - a.rz * (edgeOff - 0.05)],
          [b.x - b.rx * (edgeOff - 0.05), b.y + 0.72, b.z - b.rz * (edgeOff - 0.05)],
          [b.x - b.rx * (edgeOff - 0.05), b.y + 0.55, b.z - b.rz * (edgeOff - 0.05)],
          edgeCol, 0.85, [0, 1, 0]
        );
        glow.addQuad(
          [a.x + a.rx * (edgeOff - 0.05), a.y + 0.55, a.z + a.rz * (edgeOff - 0.05)],
          [a.x + a.rx * (edgeOff - 0.05), a.y + 0.72, a.z + a.rz * (edgeOff - 0.05)],
          [b.x + b.rx * (edgeOff - 0.05), b.y + 0.72, b.z + b.rz * (edgeOff - 0.05)],
          [b.x + b.rx * (edgeOff - 0.05), b.y + 0.55, b.z + b.rz * (edgeOff - 0.05)],
          edgeCol, 0.85, [0, 1, 0]
        );
      }

      // Dashed highway center & shoulder lines
      if (i % 3 === 0) {
        const lw = 0.16;
        glow.addQuad(
          [a.x - a.rx * lw, a.y + 0.04, a.z - a.rz * lw],
          [a.x + a.rx * lw, a.y + 0.04, a.z + a.rz * lw],
          [b.x + b.rx * lw, b.y + 0.04, b.z + b.rz * lw],
          [b.x - b.rx * lw, b.y + 0.04, b.z - b.rz * lw],
          lineRgb, 0.9, [0, 1, 0]
        );
      }

      // Streetlamps with light halo & overhead arms
      if (i % 8 === 0) {
        const side = (i / 8) % 2 === 0 ? 1 : -1;
        const lx = a.x + a.rx * side * (halfW + 1.8);
        const lz = a.z + a.rz * side * (halfW + 1.8);
        solid.addBox(lx, a.y + 4.8, lz, 0.28, 9.6, 0.28, [0.28, 0.32, 0.4]);
        solid.addBox(lx - a.rx * side * 1.1, a.y + 9.4, lz - a.rz * side * 1.1, 2.4, 0.2, 0.25, [0.28, 0.32, 0.4]);
        glow.addBox(lx - a.rx * side * 1.8, a.y + 9.25, lz - a.rz * side * 1.8, 1.4, 0.22, 0.55, lampRgb, 1, true);
      }

      // Detailed Textured City Skyscrapers / Canyon Cliffs
      if (i % 6 === 0) {
        for (const side of [-1, 1]) {
          const seed = ((i * 73 + (side > 0 ? 19 : 7)) % 100) / 100;
          const dist = halfW + 15 + seed * 15;
          const bx = a.x + a.rx * side * dist;
          const bz = a.z + a.rz * side * dist;
          const bw = 12 + seed * 12;
          const bh = track.id === 'alpine' ? 16 + seed * 24 : 28 + seed * 46;
          if (track.id === 'alpine') {
            solid.addTaperedBox(bx, bh * 0.5 - 4, bz, bw * 1.2, bw * 0.65, bh, bw * 1.2, bw * 0.65, seed > 0.5 ? bldgARgb : bldgBRgb);
          } else {
            city.addBox(bx, bh * 0.5 - 4, bz, bw, bh, bw, [1.0, 1.0, 1.0], 1, false, 0.05);
            const trim = seed > 0.5 ? neonARgb : neonBRgb;
            glow.addBox(bx, bh - 4.3, bz, bw + 0.35, 0.7, bw + 0.35, trim, 0.9, true);
          }
        }
      }

      // 3D Lit Highway Tunnel Section (approx 16% to 25% around track)
      const tunnelStart = Math.floor(len * 0.17);
      const tunnelEnd = Math.floor(len * 0.25);
      if (i >= tunnelStart && i <= tunnelEnd) {
        const tH = 8.4;
        const tw = halfW + curbW + 0.4;
        // Concrete tunnel walls & ceiling
        solid.addQuad(
          [a.x - a.rx * tw, a.y + 0.8, a.z - a.rz * tw],
          [a.x - a.rx * tw, a.y + tH, a.z - a.rz * tw],
          [b.x - b.rx * tw, b.y + tH, b.z - b.rz * tw],
          [b.x - b.rx * tw, b.y + 0.8, b.z - b.rz * tw],
          [0.18, 0.21, 0.27], 1
        );
        solid.addQuad(
          [a.x + a.rx * tw, a.y + tH, a.z + a.rz * tw],
          [a.x + a.rx * tw, a.y + 0.8, a.z + a.rz * tw],
          [b.x + b.rx * tw, b.y + 0.8, b.z + b.rz * tw],
          [b.x + b.rx * tw, b.y + tH, b.z + b.rz * tw],
          [0.18, 0.21, 0.27], 1
        );
        solid.addQuad(
          [a.x - a.rx * tw, a.y + tH, a.z - a.rz * tw],
          [a.x + a.rx * tw, a.y + tH, a.z + a.rz * tw],
          [b.x + b.rx * tw, b.y + tH, b.z + b.rz * tw],
          [b.x - b.rx * tw, b.y + tH, b.z - b.rz * tw],
          [0.14, 0.16, 0.22], 1, [0, -1, 0]
        );
        // Overhead fluorescent tunnel strip lights
        if (i % 2 === 0) {
          glow.addQuad(
            [a.x - a.rx * 1.4, a.y + tH - 0.12, a.z - a.rz * 1.4],
            [a.x + a.rx * 1.4, a.y + tH - 0.12, a.z + a.rz * 1.4],
            [b.x + b.rx * 1.4, b.y + tH - 0.12, b.z + b.rz * 1.4],
            [b.x - b.rx * 1.4, b.y + tH - 0.12, b.z - b.rz * 1.4],
            [0.85, 0.96, 1.0], 0.95, [0, -1, 0]
          );
        }
      }

      // Overhead Highway Direction Gantry Signs & Neon Billboards
      if (i === Math.floor(len * 0.48) || i === Math.floor(len * 0.78)) {
        for (const side of [-1, 1]) {
          const px = a.x + a.rx * side * (halfW + 1.8);
          const pz = a.z + a.rz * side * (halfW + 1.8);
          solid.addBox(px, a.y + 4.8, pz, 0.7, 9.6, 0.7, [0.3, 0.35, 0.42]);
        }
        // Green/Teal highway overhead board
        solid.addQuad(
          [a.x - a.rx * (halfW + 1.5), a.y + 7.6, a.z - a.rz * (halfW + 1.5)],
          [a.x + a.rx * (halfW + 1.5), a.y + 7.6, a.z + a.rz * (halfW + 1.5)],
          [a.x + a.rx * (halfW + 1.5), a.y + 9.8, a.z + a.rz * (halfW + 1.5)],
          [a.x - a.rx * (halfW + 1.5), a.y + 9.8, a.z - a.rz * (halfW + 1.5)],
          [0.05, 0.34, 0.24], 1
        );
        glow.addQuad(
          [a.x - a.rx * (halfW * 0.55), a.y + 8.3, a.z - a.rz * (halfW * 0.55) - 0.08],
          [a.x + a.rx * (halfW * 0.55), a.y + 8.3, a.z + a.rz * (halfW * 0.55) - 0.08],
          [a.x + a.rx * (halfW * 0.55), a.y + 9.0, a.z + a.rz * (halfW * 0.55) - 0.08],
          [a.x - a.rx * (halfW * 0.55), a.y + 9.0, a.z - a.rz * (halfW * 0.55) - 0.08],
          [0.92, 0.98, 1.0], 0.95, [0, 1, 0]
        );
      }

      // Roadside Neon Billboards
      if (i % 24 === 12 && (i < tunnelStart || i > tunnelEnd)) {
        const side = (i % 48 === 12) ? 1 : -1;
        const bx = a.x + a.rx * side * (halfW + 4.5);
        const bz = a.z + a.rz * side * (halfW + 4.5);
        solid.addBox(bx, a.y + 3.2, bz, 0.45, 6.4, 0.45, [0.22, 0.26, 0.34]);
        const bCol = side > 0 ? neonARgb : neonBRgb;
        glow.addBox(bx, a.y + 6.4, bz, 0.3, 2.8, 5.4, bCol, 0.85, true);
      }
    }

    // Start / Finish Checkered Line & Overhead Gantry
    const s0 = samples[0];
    const s1 = samples[1];
    const cells = 14;
    const cellW = roadWidth / cells;
    for (let c = 0; c < cells; c++) {
      const u0 = -halfW + c * cellW;
      const u1 = u0 + cellW;
      const col = c % 2 === 0 ? [1, 1, 1] : [0.08, 0.09, 0.12];
      glow.addQuad(
        [s0.x + s0.rx * u0, s0.y + 0.05, s0.z + s0.rz * u0],
        [s0.x + s0.rx * u1, s0.y + 0.05, s0.z + s0.rz * u1],
        [s1.x + s1.rx * u1, s1.y + 0.05, s1.z + s1.rz * u1],
        [s1.x + s1.rx * u0, s1.y + 0.05, s1.z + s1.rz * u0],
        col, 0.95, [0, 1, 0]
      );
    }
    for (const side of [-1, 1]) {
      const px = s0.x + s0.rx * side * (halfW + 1.8);
      const pz = s0.z + s0.rz * side * (halfW + 1.8);
      solid.addBox(px, s0.y + 5.5, pz, 1.0, 11, 1.0, [0.22, 0.26, 0.34]);
    }
    glow.addQuad(
      [s0.x - s0.rx * (halfW + 2), s0.y + 9.0, s0.z - s0.rz * (halfW + 2)],
      [s0.x + s0.rx * (halfW + 2), s0.y + 9.0, s0.z + s0.rz * (halfW + 2)],
      [s0.x + s0.rx * (halfW + 2), s0.y + 10.8, s0.z + s0.rz * (halfW + 2)],
      [s0.x - s0.rx * (halfW + 2), s0.y + 10.8, s0.z - s0.rz * (halfW + 2)],
      neonARgb, 0.9, [0, 1, 0]
    );

    // Boost pads
    for (const pad of track.boostPads) {
      const smp = samples[pad.index];
      const next = samples[(pad.index + 2) % len];
      const pw = 2.4;
      const offset = (pad.x - smp.x) * smp.rx + (pad.z - smp.z) * smp.rz;
      glow.addQuad(
        [smp.x + smp.rx * (offset - pw), smp.y + 0.06, smp.z + smp.rz * (offset - pw)],
        [smp.x + smp.rx * (offset + pw), smp.y + 0.06, smp.z + smp.rz * (offset + pw)],
        [next.x + next.rx * (offset + pw), next.y + 0.06, next.z + next.rz * (offset + pw)],
        [next.x + next.rx * (offset - pw), next.y + 0.06, next.z + next.rz * (offset - pw)],
        [0, 0.95, 1.0], 0.9, [0, 1, 0]
      );
    }

    track.meshes = {
      road: road.build(gl),
      city: city.build(gl),
      solid: solid.build(gl),
      glow: glow.build(gl),
    };
    return track.meshes;
  }

  const TRACK_DEFS = [
    {
      id: 'sunset',
      name: 'Olympic City',
      subtitle: 'Wet-asphalt downtown bridges & neon skyscrapers',
      difficulty: 'Easy',
      roadWidth: 26,
      palette: {
        fog: '#0c1020',
        ground: '#090d18',
        road: '#1a202c',
        curbA: '#ff2e4c',
        curbB: '#e2e8f0',
        centerLine: '#fbbf24',
        lampPole: '#ffd166',
        buildingA: '#111827',
        buildingB: '#1a2438',
        neonA: '#00e5ff',
        neonB: '#ff2e93',
      },
      boostIndices: [
        { ratio: 0.14, lane: 0 },
        { ratio: 0.54, lane: -0.35 },
        { ratio: 0.82, lane: 0.3 },
      ],
      controlPoints: [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 2, z: 120 },
        { x: 55, y: 6, z: 210 },
        { x: 165, y: 8, z: 215 },
        { x: 225, y: 3, z: 135 },
        { x: 175, y: 0, z: 45 },
        { x: 225, y: 4, z: -45 },
        { x: 185, y: 7, z: -140 },
        { x: 65, y: 3, z: -155 },
        { x: -10, y: 0, z: -90 },
      ],
    },
    {
      id: 'neon',
      name: 'Bayview Expressway',
      subtitle: 'Elevated midnight highway & harbor chicanes',
      difficulty: 'Medium',
      roadWidth: 24,
      palette: {
        fog: '#090b1a',
        ground: '#070b18',
        road: '#151b28',
        curbA: '#00e5ff',
        curbB: '#ff2e93',
        centerLine: '#00e5ff',
        lampPole: '#00e5ff',
        buildingA: '#0f172a',
        buildingB: '#1e293b',
        neonA: '#00e5ff',
        neonB: '#a855f7',
      },
      boostIndices: [
        { ratio: 0.08, lane: 0 },
        { ratio: 0.42, lane: 0.35 },
        { ratio: 0.72, lane: -0.3 },
      ],
      controlPoints: [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 5, z: 130 },
        { x: 65, y: 11, z: 220 },
        { x: 140, y: 8, z: 160 },
        { x: 215, y: 3, z: 225 },
        { x: 265, y: 0, z: 130 },
        { x: 205, y: 5, z: 35 },
        { x: 245, y: 10, z: -60 },
        { x: 175, y: 6, z: -150 },
        { x: 85, y: 2, z: -95 },
        { x: 25, y: 4, z: -155 },
        { x: -15, y: 0, z: -85 },
      ],
    },
    {
      id: 'alpine',
      name: 'Carbon Canyon',
      subtitle: 'Steep midnight mountain climb & drift switchbacks',
      difficulty: 'Hard',
      roadWidth: 22,
      palette: {
        fog: '#101420',
        ground: '#111822',
        road: '#202632',
        curbA: '#ffc83d',
        curbB: '#1e2430',
        centerLine: '#ffc83d',
        lampPole: '#ff9f1c',
        buildingA: '#1d2733',
        buildingB: '#2a3747',
        neonA: '#ff9f1c',
        neonB: '#fde047',
      },
      boostIndices: [
        { ratio: 0.2, lane: 0 },
        { ratio: 0.62, lane: 0 },
        { ratio: 0.9, lane: 0.3 },
      ],
      controlPoints: [
        { x: 0, y: 0, z: 0 },
        { x: -15, y: 6, z: 135 },
        { x: 40, y: 14, z: 220 },
        { x: 110, y: 18, z: 165 },
        { x: 85, y: 14, z: 65 },
        { x: 160, y: 10, z: 45 },
        { x: 190, y: 6, z: 165 },
        { x: 265, y: 12, z: 185 },
        { x: 275, y: 16, z: 55 },
        { x: 205, y: 11, z: -40 },
        { x: 235, y: 7, z: -135 },
        { x: 145, y: 3, z: -185 },
        { x: 75, y: 2, z: -100 },
        { x: 10, y: 0, z: -120 },
      ],
    },
  ];

  const TRACKS = TRACK_DEFS.map(buildTrack3D);

  function getTrackById(id) {
    return TRACKS.find((t) => t.id === id) || TRACKS[0];
  }

  function projectOntoTrack(track, x, z, hintIndex = -1) {
    const samples = track.samples;
    const len = samples.length;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex >= 0) {
      const win = 28;
      for (let offset = -win; offset <= win; offset++) {
        const idx = (hintIndex + offset + len) % len;
        const dx = x - samples[idx].x;
        const dz = z - samples[idx].z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
      if (bestDistSq > (track.roadWidth * 1.5) ** 2) {
        for (let i = 0; i < len; i++) {
          const dx = x - samples[i].x;
          const dz = z - samples[i].z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < len; i++) {
        const dx = x - samples[i].x;
        const dz = z - samples[i].z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }

    const smp = samples[bestIdx];
    const dx = x - smp.x;
    const dz = z - smp.z;
    const signedOffset = dx * smp.rx + dz * smp.rz;
    const dist = Math.hypot(dx, dz);

    return {
      index: bestIdx,
      dist,
      signedOffset,
      s: smp.s,
      progress: bestIdx / len,
      tx: smp.tx,
      ty: smp.ty,
      tz: smp.tz,
      rx: smp.rx,
      rz: smp.rz,
      y: smp.y,
      pitch: smp.pitch,
      closestX: smp.x,
      closestZ: smp.z,
    };
  }

  Object.assign(window.ApexDrift, {
    TRACKS,
    getTrackById,
    projectOntoTrack,
    buildTrackMeshes,
  });
})();
