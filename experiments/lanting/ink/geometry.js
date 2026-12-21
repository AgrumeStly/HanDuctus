// Synthetic ellipses only. No fonts, scans or external assets.
const InkGeometry = (() => {
  "use strict";
  const width = 240, height = 420, tau = Math.PI*2;
  const manifest = {
    source: {versionId: "ellipses-1", fictional: true, imageSize: [width*3, height]},
    lines: [
      // Each loop is defined by radii, rotation, vertical offset and band thickness.
      [[57, 164, 0.43, -6, 26], [46, 139, -0.49, 10, 15]],
      [[48, 151, -0.43, 15, 19], [84, 110, 0.46, -25, 24]],
      [[64, 150, 0.11, -10, 27], [36, 168, 0.53, 8, 13]]
    ].map((loops, i) => ({
      id: "G" + (i+1), box: [(2-i)*width, 0, width, height],
      startMs: 4400*i, endMs: 4400*i + 4200, loops
    }))
  };

  function band(spec, thin) {
    const [rx, ry, rotate, dy, thickness] = spec;
    const c = Math.cos(rotate), s = Math.sin(rotate);
    // Arc length table. Extra time near the ends of the major axis softens turns.
    const lengths = [0];
    for (let i = 0; i < 1024; i++) {
      const a = (i+0.5)*tau/1024;
      const speed = Math.hypot(rx*Math.cos(a), ry*Math.sin(a));
      lengths.push(lengths[i] + speed*(1 + 0.48*Math.cos(a)**6));
    }
    return (x, y) => {
      const u = (x*c + (y-dy)*s)/rx, v = ((y-dy)*c - x*s)/ry;
      const r = Math.hypot(u,v);
      if (r < 0.45 || r > 1.55) return null;
      const a = (Math.atan2(u, -v) + tau) % tau;
      const k = a/tau*1024, n = Math.floor(k);
      const progress = (lengths[n] + (k-n)*(lengths[n+1]-lengths[n])) / lengths[1024];
      const distance = (r-1)*r / Math.hypot(u/rx, v/ry);
      const half = thickness*(0.50 + 0.19*Math.sin(2*a+0.3) + 0.08*Math.cos(3*a));
      const b = distance/half;
      if (Math.abs(b) > 1.35) return null;

      // Deterministic grain, translucent bands and actual empty channels.
      const grain = ((Math.imul(x+103, 73856093) ^ Math.imul(y+239, 19349663)) & 255)/255;
      const edge = Math.min(1, Math.max(0, half + 0.5 + grain - Math.abs(distance)));
      const channels = b + 0.028*Math.sin(8*a) + 0.012*Math.sin(19*a);
      const dry = edge > 0 && a > 2.9 && a < 5.6 &&
        (Math.abs(channels - 0.18) < 0.095 || Math.abs(channels + 0.28) < 0.055 ||
          (a > 3.7 && Math.abs(channels - 0.57) < 0.045));
      const fibre = 0.8 + 0.14*Math.cos(28*channels) + grain*0.06;
      const shade = thin ? 0.78 + 0.17*Math.sin(a) : 0.60 + 0.40*Math.sin(a-0.4);
      const alpha = dry ? 0 : Math.round(255*edge*shade*(a > 3 ? fibre : 0.96 + grain*0.04));
      return {alpha, progress, dry};
    };
  }

  // The reference is composited first, independently of timing and segment ownership.
  // The second pass can increase opacity only by the amount still missing from it.
  function makeLine(line, referenceOnly = false) {
    const {id, startMs, loops} = line;
    const first = band(loops[0], false), second = band(loops[1], true);
    const rgba = new Uint8ClampedArray(width*height*4);
    const firstAlpha = new Uint8Array(width*height);
    const dry = [];
    const parts = [[], [], [], []];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y*width+x;
        const a = first(x-width/2, y-height/2), b = second(x-width/2, y-height/2);
        const base = a?.alpha || 0, top = b?.alpha || 0;
        const final = Math.round(top + base*(1-top/255));
        rgba[p*4+3] = final;
        if (referenceOnly) continue;
        firstAlpha[p] = base;
        if ((a?.dry || b?.dry) && !final) dry.push(p);
        if (base) {
          const f = a.progress, t = startMs + Math.round(2164*f);
          const part = f < 0.4 ? 0 : f < 0.6 ? 1 : 2;
          parts[part].push(p, t, t+36, base);
        }
        if (final > base) {
          const t = startMs + 2300 + Math.round(1864*b.progress);
          parts[3].push(p, t, t+36, final-base);
        }
      }
    }
    if (referenceOnly) return rgba;
    const owners = [["a"], ["a","b"], ["b"], ["c"]];
    const segments = parts.map((samples, i) => ({
      id: id + "-" + (i+1), owners: owners[i].map(suffix => id+suffix),
      samples: Uint32Array.from(samples)
    }));
    return {id, rgba, segments, firstAlpha, dry};
  }

  function reference() {
    const [w,h] = manifest.source.imageSize;
    const result = new Uint8ClampedArray(w*h*4);
    for (const line of manifest.lines) {
      const rgba = makeLine(line, true);
      for (let y = 0; y < height; y++) {
        const offset = y*width*4;
        result.set(rgba.subarray(offset, offset+width*4), (y*w + line.box[0])*4);
      }
    }
    return result;
  }

  return {manifest, makeLine, reference};
})();
if (typeof module !== "undefined") module.exports = InkGeometry;
