// Sums for three dimensions, and a thin layer over WebGL 2.
globalThis.K = globalThis.K || {};
(function (K) {
  const Q = K.Q = { // turns, as [x, y, z, w]
    // The turn that faces along f with its roof towards u.
    look(fx, fy, fz, ux = 0, uy = 1, uz = 0) {
      let l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; let rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx; l = Math.hypot(rx, ry, rz);
      if (l < 1e-4) { rx = fz; ry = 0; rz = -fx; l = Math.hypot(rx, rz); if (l < 1e-4) { rx = 1; rz = 0; l = 1; } } rx /= l; ry /= l; rz /= l; const vx = fy * rz - fz * ry, vy = fz * rx - fx * rz, vz = fx * ry - fy * rx, t = rx + vy + fz; let s;
      if (t > 0) { s = Math.sqrt(t + 1) * 2; return [(vz - fy) / s, (fx - rz) / s, (ry - vx) / s, s / 4]; }
      if (rx > vy && rx > fz) { s = Math.sqrt(1 + rx - vy - fz) * 2; return [s / 4, (vx + ry) / s, (fx + rz) / s, (vz - fy) / s]; }
      if (vy > fz) { s = Math.sqrt(1 + vy - rx - fz) * 2; return [(vx + ry) / s, s / 4, (fy + vz) / s, (fx - rz) / s]; }
      s = Math.sqrt(1 + fz - rx - vy) * 2; return [(fx + rz) / s, (fy + vz) / s, s / 4, (ry - vx) / s];
    },
    rot(q, x, y, z) { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx]; },
    mul: (p, q) => [p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1], p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0], p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3], p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2]],
    // From a towards b, by a share t of the way.
    mix(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], g = 1; if (d < 0) { d = -d; g = -1; } let u = 1 - t, v = t; if (d < 0.9995) { const h = Math.acos(d), s = Math.sin(h); u = Math.sin(u * h) / s; v = Math.sin(v * h) / s; } v *= g; const r = [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, a[3] * u + b[3] * v], l = Math.hypot(r[0], r[1], r[2], r[3]) || 1; return [r[0] / l, r[1] / l, r[2] / l, r[3] / l]; },
    angle: (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))),
  };
  const X = K.X = { // 4 x 4 tables, column by column
    perspective(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), k = 1 / (n - f); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * k, -1, 0, 0, 2 * f * n * k, 0]; },
    ortho(r, n, f) { return [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]; },
    // Eye at e, looking at c.
    view(e, c, up = [0, 1, 0]) { let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]], l = Math.hypot(...z) || 1; z = z.map((v) => v / l); let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]; l = Math.hypot(...x) || 1; x = x.map((v) => v / l); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]; },
    mul(a, b) { const r = new Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; },
    inv(m) { const r = new Array(16), s = []; for (let i = 0; i < 4; i++) { s.push([m[i], m[4 + i], m[8 + i], m[12 + i], +(i === 0), +(i === 1), +(i === 2), +(i === 3)]); } for (let i = 0; i < 4; i++) { let p = i; for (let j = i + 1; j < 4; j++) if (Math.abs(s[j][i]) > Math.abs(s[p][i])) p = j; [s[i], s[p]] = [s[p], s[i]]; const d = s[i][i] || 1e-12; for (let k = 0; k < 8; k++) s[i][k] /= d; for (let j = 0; j < 4; j++) if (j !== i) { const f = s[j][i]; for (let k = 0; k < 8; k++) s[j][k] -= f * s[i][k]; } } for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = s[i][4 + j]; return r; },
  };
  K.random = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  K.GL = class {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('This device cannot show 3D graphics (WebGL 2 is missing).');
      this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear'); this.bytes = gl.createBuffer();
    }
    program(vs, fs, name) {
      const gl = this.gl, p = gl.createProgram(), head = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DShadow;\n'; const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, head + s); gl.compileShader(o); gl.attachShader(p, o); return o; });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + sh.map((o) => gl.getShaderInfoLog(o)).join('') + gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = { at: gl.getUniformLocation(p, a.name), type: a.type }; } return { p, u };
    }
    // Pick a program and set its inputs. A texture is { tex, kind } and takes the next free unit.
    use(pr, vals) {
      const gl = this.gl; gl.useProgram(pr.p); let unit = 0;
      for (const k in vals) { const u = pr.u[k]; if (!u) continue; const v = vals[k];
        if (v && v.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(v.kind || gl.TEXTURE_2D, v.tex); gl.uniform1i(u.at, unit++); continue; }
        switch (u.type) { case gl.FLOAT: if (v.length !== undefined) gl.uniform1fv(u.at, v); else gl.uniform1f(u.at, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.at, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.at, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.at, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.at, false, v); break; default: gl.uniform1i(u.at, v); } }
    }
    buffer(data, target) { const gl = this.gl, b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER; gl.bindBuffer(target, b); gl.bufferData(target, data, target === gl.ARRAY_BUFFER && typeof data === 'number' ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; }
    // A stream of floats, written afresh every frame.
    stream(n) { return { buf: this.buffer(n * 4), a: new Float32Array(n), n: 0 }; }
    send(s) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, s.buf); gl.bufferData(gl.ARRAY_BUFFER, s.a.byteLength, gl.DYNAMIC_DRAW); if (s.n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.a, 0, s.n); }
    // attrs: [buffer, stride in bytes, per instance, [[place, size, type, normalise, offset], ...]]
    vao(attrs, index) {
      const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v);
      for (const [buf, stride, inst, l] of attrs) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [at, size, type, norm, off] of l) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type || gl.FLOAT, !!norm, stride, off); if (inst) gl.vertexAttribDivisor(at, 1); } }
      if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bindVertexArray(null); return v;
    }
    texture(w, h, { format, inner, type, filter, data = null, wrap } = {}) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner || gl.RGBA8, w, h, 0, format || gl.RGBA, type || gl.UNSIGNED_BYTE, data); const f = filter || gl.LINEAR, e = wrap || gl.CLAMP_TO_EDGE; for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, e], [gl.TEXTURE_WRAP_T, e]]) gl.texParameteri(gl.TEXTURE_2D, k, x); return t; }
    // Somewhere to draw: a picture, with a depth buffer and smoothed edges if asked.
    target(w, h, { depth = false, samples = 0, hdr = false } = {}) {
      const gl = this.gl, inner = hdr && this.hdr ? gl.RGBA16F : gl.RGBA8, type = hdr && this.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, t = { w, h, fb: gl.createFramebuffer(), free: [] }; t.tex = this.texture(w, h, { inner, type }); t.free.push(() => gl.deleteTexture(t.tex)); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      const rb = (f, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); t.free.push(() => gl.deleteRenderbuffer(r)); };
      if (samples) { const most = gl.getInternalformatParameter(gl.RENDERBUFFER, inner, gl.SAMPLES); samples = Math.min(samples, most && most.length ? most[0] : 0); }
      if (samples) { t.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); rb(inner, gl.COLOR_ATTACHMENT0); } if (depth) rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
      t.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return t;
    }
    drop(t) { if (!t) return; for (const f of t.free) f(); this.gl.deleteFramebuffer(t.fb); if (t.ms) this.gl.deleteFramebuffer(t.ms); }
    onto(t, w, h) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.ms || t.fb : null); gl.viewport(0, 0, t ? t.w : w, t ? t.h : h); }
    resolve(t) { if (!t.ms) return; const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fb); gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
  };
})(globalThis.K);
