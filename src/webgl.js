(() => {
  'use strict';
  // Upgraded WebGL 1.0 renderer with procedural textures, Blinn-Phong + Fresnel reflections,
  // dynamic headlight illumination, and police siren point lighting.
  window.ApexDrift = window.ApexDrift || {};

  const Mat4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    perspective(out, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy / 2);
      const nf = 1 / (near - far);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    lookAt(out, eye, center, up) {
      let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[15] = 1;
      return out;
    },
    fromTRS(out, tx, ty, tz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
      const cy = Math.cos(ry), syaw = Math.sin(ry);
      const cx = Math.cos(rx), sp = Math.sin(rx);
      const cz = Math.cos(rz), sr = Math.sin(rz);

      const m00 = cy * cz + syaw * sp * sr;
      const m01 = cz * syaw * sp - cy * sr;
      const m02 = cx * syaw;

      const m10 = cx * sr;
      const m11 = cx * cz;
      const m12 = -sp;

      const m20 = cy * sp * sr - syaw * cz;
      const m21 = syaw * sr + cy * cz * sp;
      const m22 = cy * cx;

      out[0] = m00 * sx; out[1] = m10 * sx; out[2] = m20 * sx; out[3] = 0;
      out[4] = m01 * sy; out[5] = m11 * sy; out[6] = m21 * sy; out[7] = 0;
      out[8] = m02 * sz; out[9] = m12 * sz; out[10] = m22 * sz; out[11] = 0;
      out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
      return out;
    },
  };

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
  }

  // Vertex stride: x, y, z, nx, ny, nz, u, v, r, g, b, a (12 floats)
  class MeshBuilder {
    constructor() {
      this.verts = [];
    }

    pushVertex(x, y, z, nx, ny, nz, u, v, color, a = 1) {
      this.verts.push(x, y, z, nx, ny, nz, u, v, color[0], color[1], color[2], a);
    }

    addQuad(p0, p1, p2, p3, color, alpha = 1, normalOverride = null, uvs = null) {
      let nx, ny, nz;
      if (normalOverride) {
        [nx, ny, nz] = normalOverride;
      } else {
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
        const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        nx = uy * vz - uz * vy;
        ny = uz * vx - ux * vz;
        nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
      }
      const uv0 = uvs ? uvs[0] : [0, 0];
      const uv1 = uvs ? uvs[1] : [1, 0];
      const uv2 = uvs ? uvs[2] : [1, 1];
      const uv3 = uvs ? uvs[3] : [0, 1];

      this.pushVertex(p0[0], p0[1], p0[2], nx, ny, nz, uv0[0], uv0[1], color, alpha);
      this.pushVertex(p1[0], p1[1], p1[2], nx, ny, nz, uv1[0], uv1[1], color, alpha);
      this.pushVertex(p2[0], p2[1], p2[2], nx, ny, nz, uv2[0], uv2[1], color, alpha);

      this.pushVertex(p0[0], p0[1], p0[2], nx, ny, nz, uv0[0], uv0[1], color, alpha);
      this.pushVertex(p2[0], p2[1], p2[2], nx, ny, nz, uv2[0], uv2[1], color, alpha);
      this.pushVertex(p3[0], p3[1], p3[2], nx, ny, nz, uv3[0], uv3[1], color, alpha);
    }

    addTri(p0, p1, p2, color, alpha = 1, normalOverride = null) {
      let nx, ny, nz;
      if (normalOverride) {
        [nx, ny, nz] = normalOverride;
      } else {
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
        const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        nx = uy * vz - uz * vy;
        ny = uz * vx - ux * vz;
        nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
      }
      this.pushVertex(p0[0], p0[1], p0[2], nx, ny, nz, 0, 0, color, alpha);
      this.pushVertex(p1[0], p1[1], p1[2], nx, ny, nz, 1, 0, color, alpha);
      this.pushVertex(p2[0], p2[1], p2[2], nx, ny, nz, 0.5, 1, color, alpha);
    }

    addBox(cx, cy, cz, w, h, d, color, alpha = 1, emissive = false, uvScale = 1) {
      const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
      const x0 = cx - hw, x1 = cx + hw;
      const y0 = cy - hh, y1 = cy + hh;
      const z0 = cz - hd, z1 = cz + hd;
      const nUp = emissive ? [0, 1, 0] : null;
      const uw = w * uvScale, uh = h * uvScale, ud = d * uvScale;

      this.addQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color, alpha, nUp || [0, 0, 1], [[0, 0], [uw, 0], [uw, uh], [0, uh]]);
      this.addQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color, alpha, nUp || [0, 0, -1], [[0, 0], [uw, 0], [uw, uh], [0, uh]]);
      this.addQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color, alpha, [0, 1, 0], [[0, 0], [uw, 0], [uw, ud], [0, ud]]);
      this.addQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color, alpha, [0, -1, 0]);
      this.addQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color, alpha, nUp || [1, 0, 0], [[0, 0], [ud, 0], [ud, uh], [0, uh]]);
      this.addQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color, alpha, nUp || [-1, 0, 0], [[0, 0], [ud, 0], [ud, uh], [0, uh]]);
    }

    addTaperedBox(cx, cy, cz, wBot, wTop, h, dBot, dTop, color, alpha = 1) {
      const hb0 = wBot * 0.5, ht0 = wTop * 0.5;
      const db0 = dBot * 0.5, dt0 = dTop * 0.5;
      const y0 = cy - h * 0.5, y1 = cy + h * 0.5;

      const b0 = [cx - hb0, y0, cz + db0];
      const b1 = [cx + hb0, y0, cz + db0];
      const b2 = [cx + hb0, y0, cz - db0];
      const b3 = [cx - hb0, y0, cz - db0];

      const t0 = [cx - ht0, y1, cz + dt0];
      const t1 = [cx + ht0, y1, cz + dt0];
      const t2 = [cx + ht0, y1, cz - dt0];
      const t3 = [cx - ht0, y1, cz - dt0];

      this.addQuad(b0, b1, t1, t0, color, alpha);
      this.addQuad(b2, b3, t3, t2, color, alpha);
      this.addQuad(t0, t1, t2, t3, color, alpha, [0, 1, 0]);
      this.addQuad(b3, b2, b1, b0, color, alpha, [0, -1, 0]);
      this.addQuad(b1, b2, t2, t1, color, alpha);
      this.addQuad(b3, b0, t0, t3, color, alpha);
    }

    // Cylinder oriented along X-axis (for realistic round car wheels)
    addWheelCylinder(cx, cy, cz, radius, width, segments, tireColor, rimColor) {
      const x0 = cx - width * 0.5;
      const x1 = cx + width * 0.5;
      const rimR = radius * 0.58;
      for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 1) / segments) * Math.PI * 2;
        const y0 = cy + Math.cos(a0) * radius;
        const z0 = cz + Math.sin(a0) * radius;
        const y1 = cy + Math.cos(a1) * radius;
        const z1 = cz + Math.sin(a1) * radius;

        const ny = Math.cos((a0 + a1) * 0.5);
        const nz = Math.sin((a0 + a1) * 0.5);

        // Tire tread
        this.addQuad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], tireColor, 1, [0, ny, nz]);

        // Sidewalls + Rim
        const ry0 = cy + Math.cos(a0) * rimR;
        const rz0 = cz + Math.sin(a0) * rimR;
        const ry1 = cy + Math.cos(a1) * rimR;
        const rz1 = cz + Math.sin(a1) * rimR;

        this.addQuad([x1, ry0, rz0], [x1, y0, z0], [x1, y1, z1], [x1, ry1, rz1], tireColor, 1, [1, 0, 0]);
        this.addQuad([x0, y0, z0], [x0, ry0, rz0], [x0, ry1, rz1], [x0, y1, z1], tireColor, 1, [-1, 0, 0]);

        const spokeCol = i % 2 === 0 ? rimColor : [rimColor[0] * 0.55, rimColor[1] * 0.55, rimColor[2] * 0.55];
        this.addTri([x1 + 0.01, cy, cz], [x1 + 0.01, ry0, rz0], [x1 + 0.01, ry1, rz1], spokeCol, 1, [1, 0, 0]);
        this.addTri([x0 - 0.01, cy, cz], [x0 - 0.01, ry1, rz1], [x0 - 0.01, ry0, rz0], spokeCol, 1, [-1, 0, 0]);
      }
    }

    // Lofted 2D side profile extruded along width (sculpted supercar body!)
    addLoftedBody(profileYZ, width, color, alpha = 1) {
      // profileYZ is ordered loop: [{y, z, wScale}]
      const n = profileYZ.length;
      const hw = width * 0.5;
      for (let i = 0; i < n; i++) {
        const a = profileYZ[i];
        const b = profileYZ[(i + 1) % n];
        const wa = hw * (a.wScale ?? 1);
        const wb = hw * (b.wScale ?? 1);
        this.addQuad(
          [-wa, a.y, a.z],
          [wa, a.y, a.z],
          [wb, b.y, b.z],
          [-wb, b.y, b.z],
          color,
          alpha
        );
      }
      // Left & Right side caps (fan from centroid)
      let cy = 0, cz = 0;
      for (const p of profileYZ) { cy += p.y; cz += p.z; }
      cy /= n; cz /= n;
      for (let i = 0; i < n; i++) {
        const a = profileYZ[i];
        const b = profileYZ[(i + 1) % n];
        const wa = hw * (a.wScale ?? 1);
        const wb = hw * (b.wScale ?? 1);
        this.addTri([hw, cy, cz], [wa, a.y, a.z], [wb, b.y, b.z], color, alpha, [1, 0, 0]);
        this.addTri([-hw, cy, cz], [-wb, b.y, b.z], [-wa, a.y, a.z], color, alpha, [-1, 0, 0]);
      }
    }

    build(gl) {
      const data = new Float32Array(this.verts);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return {
        buffer,
        vertexCount: data.length / 12,
      };
    }
  }

  function makeTexture(gl, size, drawFn, repeat = true) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  function createProceduralTextures(gl) {
    // 1. Wet Asphalt Texture (aggregate grain + tire wear tracks + wet puddles)
    const asphalt = makeTexture(gl, 512, (ctx, s) => {
      ctx.fillStyle = '#202530';
      ctx.fillRect(0, 0, s, s);

      // Subtle tire track darkening on lanes
      const g1 = ctx.createLinearGradient(0, 0, s, 0);
      g1.addColorStop(0, 'rgba(0,0,0,0.22)');
      g1.addColorStop(0.18, 'rgba(0,0,0,0.0)');
      g1.addColorStop(0.28, 'rgba(0,0,0,0.28)');
      g1.addColorStop(0.5, 'rgba(255,255,255,0.06)');
      g1.addColorStop(0.72, 'rgba(0,0,0,0.28)');
      g1.addColorStop(0.82, 'rgba(0,0,0,0.0)');
      g1.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, s, s);

      // Fine asphalt stone noise
      const img = ctx.getImageData(0, 0, s, s);
      const d = img.data;
      let seed = 1337;
      for (let i = 0; i < d.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const n = ((seed & 255) - 128) * 0.14;
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n + 3));
      }
      ctx.putImageData(img, 0, 0);

      // Wet reflective patches
      for (let i = 0; i < 14; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const px = (seed % s);
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const py = (seed % s);
        const rad = 28 + (seed % 45);
        const pGrad = ctx.createRadialGradient(px, py, 2, px, py, rad);
        pGrad.addColorStop(0, 'rgba(130, 180, 255, 0.12)');
        pGrad.addColorStop(1, 'rgba(130, 180, 255, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 2. Skyscraper Glass & Lit Windows Texture
    const building = makeTexture(gl, 512, (ctx, s) => {
      ctx.fillStyle = '#0f1624';
      ctx.fillRect(0, 0, s, s);

      const cols = 16;
      const rows = 24;
      const cw = s / cols;
      const rh = s / rows;
      let seed = 9001;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const v = (seed % 100) / 100;
          if (v < 0.28) {
            ctx.fillStyle = v < 0.12 ? 'rgba(255, 224, 150, 0.85)' : v < 0.22 ? 'rgba(140, 220, 255, 0.78)' : 'rgba(255, 160, 200, 0.6)';
          } else if (v < 0.55) {
            ctx.fillStyle = 'rgba(35, 52, 82, 0.7)';
          } else {
            ctx.fillStyle = 'rgba(18, 28, 46, 0.9)';
          }
          ctx.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 5);
        }
      }
    });

    // 3. Soft Radial Sprite Texture (smoke, exhaust flame, ground shadow)
    const softCircle = makeTexture(gl, 128, (ctx, s) => {
      const g = ctx.createRadialGradient(s * 0.5, s * 0.5, 2, s * 0.5, s * 0.5, s * 0.48);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.65)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }, false);

    return { asphalt, building, softCircle };
  }

  const VS_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUv;
    attribute vec4 aColor;

    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;

    varying vec4 vColor;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vUv;

    void main() {
      vec4 worldPos = uModel * vec4(aPos, 1.0);
      vWorldPos = worldPos.xyz;
      vNormal = mat3(uModel) * aNormal;
      vUv = aUv;
      vColor = aColor;
      gl_Position = uProj * uView * worldPos;
    }
  `;

  const FS_SRC = `
    precision mediump float;

    varying vec4 vColor;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vUv;

    uniform sampler2D uSampler;
    uniform float uUseTex;

    uniform vec3 uCameraPos;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform vec3 uLightDir;
    uniform float uAmbient;
    uniform float uEmissive;
    uniform float uGloss;

    uniform vec3 uHeadlightPos;
    uniform vec3 uHeadlightDir;
    uniform vec3 uCopLightPos;
    uniform vec3 uCopLightCol;

    void main() {
      vec4 baseCol = vColor;
      if (uUseTex > 0.5) {
        vec4 texCol = texture2D(uSampler, vUv);
        baseCol.rgb *= texCol.rgb;
        baseCol.a *= texCol.a;
      }

      vec3 n = normalize(vNormal);
      vec3 viewDir = normalize(uCameraPos - vWorldPos);
      vec3 sunDir = normalize(uLightDir);

      float diff = max(dot(n, sunDir), 0.0);
      vec3 halfDir = normalize(sunDir + viewDir);
      float spec = pow(max(dot(n, halfDir), 0.0), 42.0) * uGloss;

      // Fresnel sky reflection for wet asphalt & glossy car paint
      float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0) * uGloss * 0.48;
      vec3 skyReflect = mix(vec3(0.08, 0.14, 0.26), vec3(0.28, 0.2, 0.36), clamp(viewDir.y + 0.5, 0.0, 1.0));

      // Dynamic Player Headlight Cone Illumination
      vec3 toFrag = vWorldPos - uHeadlightPos;
      float hDist = length(toFrag);
      vec3 hDirNorm = toFrag / max(hDist, 0.001);
      float spotAlign = dot(hDirNorm, normalize(uHeadlightDir));
      float spotCone = smoothstep(0.76, 0.94, spotAlign);
      float hAtten = 1.0 / (1.0 + hDist * hDist * 0.0022);
      float hFacing = max(dot(n, -hDirNorm), 0.18);
      vec3 headGlow = vec3(1.0, 0.95, 0.82) * spotCone * hAtten * hFacing * 1.45;

      // Dynamic Police Siren Red/Blue Point Light
      vec3 toCop = uCopLightPos - vWorldPos;
      float cDist = length(toCop);
      float cAtten = 1.0 / (1.0 + cDist * cDist * 0.009);
      float cFacing = max(dot(n, normalize(toCop)), 0.22);
      vec3 copGlow = uCopLightCol * cAtten * cFacing * 1.1;

      vec3 lit = baseCol.rgb * (uAmbient + diff * 0.55) + vec3(spec) + skyReflect * fresnel + headGlow + copGlow;
      vec3 shaded = mix(lit, baseCol.rgb, uEmissive);

      float dist = length(vWorldPos - uCameraPos);
      float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
      fogFactor = clamp(fogFactor, 0.0, 1.0);
      // Keep sky dome un-fogged when uEmissive > 0.99 and far
      vec3 finalRgb = mix(shaded, uFogColor, fogFactor * (1.0 - step(1.5, uEmissive)));

      gl_FragColor = vec4(finalRgb, baseCol.a);
    }
  `;

  function buildSkyDome(gl) {
    const b = new MeshBuilder();
    const r = 420;
    const rings = 10;
    const slices = 24;
    for (let i = 0; i < rings; i++) {
      const phi0 = (i / rings) * (Math.PI * 0.55) - 0.05;
      const phi1 = ((i + 1) / rings) * (Math.PI * 0.55) - 0.05;
      const t0 = Math.max(0, i / rings);
      const t1 = Math.max(0, (i + 1) / rings);

      // Dusk-to-midnight horizon glow gradient
      const col0 = [
        0.16 * (1 - t0) + 0.02 * t0,
        0.09 * (1 - t0) + 0.04 * t0,
        0.22 * (1 - t0) + 0.09 * t0,
      ];
      const col1 = [
        0.16 * (1 - t1) + 0.02 * t1,
        0.09 * (1 - t1) + 0.04 * t1,
        0.22 * (1 - t1) + 0.09 * t1,
      ];

      for (let j = 0; j < slices; j++) {
        const th0 = (j / slices) * Math.PI * 2;
        const th1 = ((j + 1) / slices) * Math.PI * 2;

        const p0 = [Math.cos(phi0) * Math.cos(th0) * r, Math.sin(phi0) * r, Math.cos(phi0) * Math.sin(th0) * r];
        const p1 = [Math.cos(phi0) * Math.cos(th1) * r, Math.sin(phi0) * r, Math.cos(phi0) * Math.sin(th1) * r];
        const p2 = [Math.cos(phi1) * Math.cos(th1) * r, Math.sin(phi1) * r, Math.cos(phi1) * Math.sin(th1) * r];
        const p3 = [Math.cos(phi1) * Math.cos(th0) * r, Math.sin(phi1) * r, Math.cos(phi1) * Math.sin(th0) * r];

        b.pushVertex(p0[0], p0[1], p0[2], 0, 1, 0, 0, 0, col0, 1);
        b.pushVertex(p1[0], p1[1], p1[2], 0, 1, 0, 1, 0, col0, 1);
        b.pushVertex(p2[0], p2[1], p2[2], 0, 1, 0, 1, 1, col1, 1);

        b.pushVertex(p0[0], p0[1], p0[2], 0, 1, 0, 0, 0, col0, 1);
        b.pushVertex(p2[0], p2[1], p2[2], 0, 1, 0, 1, 1, col1, 1);
        b.pushVertex(p3[0], p3[1], p3[2], 0, 1, 0, 0, 1, col1, 1);
      }
    }

    // Distant stars + glowing moon
    let seed = 4242;
    for (let s = 0; s < 90; s++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const th = ((seed % 1000) / 1000) * Math.PI * 2;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const phi = 0.14 + ((seed % 1000) / 1000) * 0.9;
      const sx = Math.cos(phi) * Math.cos(th) * (r - 6);
      const sy = Math.sin(phi) * (r - 6);
      const sz = Math.cos(phi) * Math.sin(th) * (r - 6);
      b.addBox(sx, sy, sz, 0.9, 0.9, 0.9, [0.9, 0.95, 1.0], 0.85, true);
    }

    return b.build(gl);
  }

  class WebGLRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { antialias: true, alpha: false }) ||
                 canvas.getContext('experimental-webgl', { antialias: true, alpha: false });
      this.gl = gl;
      if (!gl) return;

      this.program = this.createProgram(VS_SRC, FS_SRC);
      this.loc = {
        aPos: gl.getAttribLocation(this.program, 'aPos'),
        aNormal: gl.getAttribLocation(this.program, 'aNormal'),
        aUv: gl.getAttribLocation(this.program, 'aUv'),
        aColor: gl.getAttribLocation(this.program, 'aColor'),
        uProj: gl.getUniformLocation(this.program, 'uProj'),
        uView: gl.getUniformLocation(this.program, 'uView'),
        uModel: gl.getUniformLocation(this.program, 'uModel'),
        uSampler: gl.getUniformLocation(this.program, 'uSampler'),
        uUseTex: gl.getUniformLocation(this.program, 'uUseTex'),
        uCameraPos: gl.getUniformLocation(this.program, 'uCameraPos'),
        uFogColor: gl.getUniformLocation(this.program, 'uFogColor'),
        uFogDensity: gl.getUniformLocation(this.program, 'uFogDensity'),
        uLightDir: gl.getUniformLocation(this.program, 'uLightDir'),
        uAmbient: gl.getUniformLocation(this.program, 'uAmbient'),
        uEmissive: gl.getUniformLocation(this.program, 'uEmissive'),
        uGloss: gl.getUniformLocation(this.program, 'uGloss'),
        uHeadlightPos: gl.getUniformLocation(this.program, 'uHeadlightPos'),
        uHeadlightDir: gl.getUniformLocation(this.program, 'uHeadlightDir'),
        uCopLightPos: gl.getUniformLocation(this.program, 'uCopLightPos'),
        uCopLightCol: gl.getUniformLocation(this.program, 'uCopLightCol'),
      };

      this.textures = createProceduralTextures(gl);
      this.skyDome = buildSkyDome(gl);
      this.skyMat = Mat4.create();
      this.dynamicBuffer = gl.createBuffer();
      this.identity = Mat4.create();
      this.projMat = Mat4.create();
      this.viewMat = Mat4.create();

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    compileShader(type, src) {
      const gl = this.gl;
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
      }
      return s;
    }

    createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const p = gl.createProgram();
      gl.attachShader(p, this.compileShader(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(p, this.compileShader(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(p);
      return p;
    }

    beginFrame(eye, target, up, fovDeg, fogColor, fogDensity, lights = {}) {
      const gl = this.gl;
      if (!gl) return;
      const w = this.canvas.width;
      const h = this.canvas.height;
      gl.viewport(0, 0, w, h);
      gl.clearColor(fogColor[0], fogColor[1], fogColor[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(this.program);

      Mat4.perspective(this.projMat, (fovDeg * Math.PI) / 180, w / Math.max(1, h), 0.4, 950);
      Mat4.lookAt(this.viewMat, eye, target, up);

      gl.uniformMatrix4fv(this.loc.uProj, false, this.projMat);
      gl.uniformMatrix4fv(this.loc.uView, false, this.viewMat);
      gl.uniform3fv(this.loc.uCameraPos, eye);
      gl.uniform3fv(this.loc.uFogColor, fogColor);
      gl.uniform1f(this.loc.uFogDensity, fogDensity);
      gl.uniform3f(this.loc.uLightDir, 0.35, 0.82, 0.45);
      gl.uniform1f(this.loc.uAmbient, 0.42);

      const hPos = lights.headPos || [0, -100, 0];
      const hDir = lights.headDir || [0, -0.1, 1];
      const cPos = lights.copPos || [0, -100, 0];
      const cCol = lights.copCol || [0, 0, 0];
      gl.uniform3fv(this.loc.uHeadlightPos, hPos);
      gl.uniform3fv(this.loc.uHeadlightDir, hDir);
      gl.uniform3fv(this.loc.uCopLightPos, cPos);
      gl.uniform3fv(this.loc.uCopLightCol, cCol);

      // Draw Sky Dome centered on camera without depth write
      Mat4.fromTRS(this.skyMat, eye[0], eye[1] - 12, eye[2], 0, 0, 0);
      gl.depthMask(false);
      this.drawMesh(this.skyDome, this.skyMat, 2.0, 0.0, null);
      gl.depthMask(true);
    }

    bindAttributes() {
      const gl = this.gl;
      const stride = 12 * 4;
      gl.enableVertexAttribArray(this.loc.aPos);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(this.loc.aNormal);
      gl.vertexAttribPointer(this.loc.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(this.loc.aUv);
      gl.vertexAttribPointer(this.loc.aUv, 2, gl.FLOAT, false, stride, 6 * 4);
      gl.enableVertexAttribArray(this.loc.aColor);
      gl.vertexAttribPointer(this.loc.aColor, 4, gl.FLOAT, false, stride, 8 * 4);
    }

    drawMesh(mesh, modelMat = this.identity, emissive = 0.0, gloss = 0.35, texture = null) {
      const gl = this.gl;
      if (!gl || !mesh || mesh.vertexCount === 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      this.bindAttributes();
      gl.uniformMatrix4fv(this.loc.uModel, false, modelMat);
      gl.uniform1f(this.loc.uEmissive, emissive);
      gl.uniform1f(this.loc.uGloss, gloss);
      if (texture) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(this.loc.uSampler, 0);
        gl.uniform1f(this.loc.uUseTex, 1.0);
      } else {
        gl.uniform1f(this.loc.uUseTex, 0.0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, mesh.vertexCount);
    }

    drawDynamicBuilder(builder, emissive = 0.9, depthMask = false, texture = null) {
      const gl = this.gl;
      if (!gl || builder.verts.length === 0) return;
      const data = new Float32Array(builder.verts);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynamicBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      this.bindAttributes();
      gl.uniformMatrix4fv(this.loc.uModel, false, this.identity);
      gl.uniform1f(this.loc.uEmissive, emissive);
      gl.uniform1f(this.loc.uGloss, 0.0);
      if (texture) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(this.loc.uSampler, 0);
        gl.uniform1f(this.loc.uUseTex, 1.0);
      } else {
        gl.uniform1f(this.loc.uUseTex, 0.0);
      }
      gl.depthMask(depthMask);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 12);
      gl.depthMask(true);
    }
  }

  Object.assign(window.ApexDrift, {
    Mat4,
    hexToRgb,
    MeshBuilder,
    WebGLRenderer,
  });
})();
