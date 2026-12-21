const InkPlayback = (() => {
  "use strict";

  function check(ok, message) {
    if (!ok) throw new Error(message);
  }

  function validate({source, lines}) {
    const [w, h] = source?.imageSize ?? [];
    const positive = x => Number.isSafeInteger(x) && x > 0;
    check(positive(w) && positive(h) && source.versionId && lines.length, "Missing image or columns");
    const ids = new Set();
    let last = 0;
    for (const {id, box, startMs, endMs, gap} of lines) {
      const [x, y, width, height] = box ?? [];
      check(id && !ids.has(id), "Missing or duplicate column ID");
      check(!gap, id + " incomplete column data");
      ids.add(id);
      check(box?.length === 4 && box.every(Number.isInteger) && positive(width) && positive(height) &&
        x >= 0 && y >= 0 && x + width <= w && y + height <= h, id + " invalid image bounds");
      check(Number.isInteger(startMs) && startMs >= last && positive(endMs) &&
        endMs > startMs, id + " missing or overlapping times");
      last = endMs;
    }
    return last;
  }

  // Resolve the segment list once, independently of how many occurrences refer to it.
  // Each packed quadruple is [local pixel, onset ms, completion ms, alpha increment].
  function prepare(line, data) {
    const {id, box: [,,w,h], startMs, endMs} = line;
    check(data && data.id === id && data.rgba instanceof Uint8ClampedArray &&
      data.rgba.length === w*h*4 && data.segments?.length, id + " missing ink or segments");
    const segments = new Map();
    const sum = new Uint8Array(w*h);
    for (const segment of data.segments) {
      const {id: key, samples} = segment;
      check(key && samples instanceof Uint32Array && samples.length && samples.length % 4 === 0,
        id + " missing valid mask");
      if (segments.has(key)) {
        check(segments.get(key) === samples, key + " multiple masks for one segment");
        continue;
      }
      segments.set(key, samples);
      for (let i = 0; i < samples.length; i += 4) {
        const p = samples[i], a = samples[i+1], b = samples[i+2], delta = samples[i+3];
        check(p < w*h && a >= startMs && a < b && b <= endMs && (delta > 0 || data.solid === true) &&
          sum[p] + delta <= data.rgba[4*p+3], key + " timing or opacity out of bounds");
        sum[p] += delta;
      }
    }
    for (let p = 0; p < sum.length; p++) {
      check(sum[p] === data.rgba[p*4+3], id + " incomplete ink allocation at column pixel " + p);
    }
    return {rgba: data.rgba, segments, alpha: sum, solid: data.solid === true};
  }

  // Re-evaluate at the requested absolute time. No blending with the previous frame.
  function paint(tile, line, t, frame, stride) {
    const {alpha, rgba, segments} = tile;
    const [x, y, w] = line.box;
    alpha.fill(0);
    for (const mask of segments.values()) {
      for (let i = 0; i < mask.length; i += 4) {
        const a = mask[i+1], b = mask[i+2];
        if (tile.solid) {
          // The interval records contact uncertainty, not a fade duration.
          if (t >= (a+b)/2) alpha[mask[i]] += mask[i+3];
          continue;
        }
        if (t <= a) continue;
        const u = Math.min(1, (t-a)/(b-a));
        alpha[mask[i]] += Math.round(mask[i+3] * u*u*(3-2*u));
      }
    }
    for (let p = 0; p < alpha.length; p++) {
      if (!rgba[4*p+3]) continue; // Box overlap is allowed, shared ink is owned once.
      const out = 4*((y + Math.floor(p/w))*stride + x + p%w);
      const a = alpha[p];
      frame[out]   = a ? rgba[4*p]   : 0;
      frame[out+1] = a ? rgba[4*p+1] : 0;
      frame[out+2] = a ? rgba[4*p+2] : 0;
      frame[out+3] = a;
    }
  }

  // Reuse loaded rows and repaint only rows whose local time changed. Delay all
  // writes until the entire seek is ready, so a failed or stale seek never tears.
  function timeline(manifest, loadLine, present = () => {}) {
    const durationMs = validate(manifest);
    const {source: {imageSize: [w,h]}, lines} = manifest;
    const frame = new Uint8ClampedArray(4*w*h);
    const occupied = new Uint8Array(w*h);
    const known = new Set();
    const cache = new Map();
    let serial = 0, timeMs = 0;

    function load(line) {
      if (!cache.has(line.id)) {
        const request = Promise.resolve().then(() => loadLine(line)).then(data => {
          const tile = prepare(line, data);
          const [x,y,width] = line.box;
          const offset = p => (y + Math.floor(p/width))*w + x + p%width;
          for (const key of tile.segments.keys()) check(!known.has(key), key + " duplicate across columns");
          for (let p = 0; p < tile.alpha.length; p++) {
            if (tile.alpha[p]) check(!occupied[offset(p)], line.id + " overlapping ink requires a unique column");
          }
          for (const key of tile.segments.keys()) known.add(key);
          for (let p = 0; p < tile.alpha.length; p++) {
            if (tile.alpha[p]) occupied[offset(p)] = 1;
          }
          return tile;
        }).catch(error => {
          cache.delete(line.id);
          throw error;
        });
        cache.set(line.id, request);
      }
      return cache.get(line.id);
    }

    async function seek(ms) {
      check(Number.isFinite(ms), "Invalid time");
      const token = ++serial;
      const t = Math.max(0, Math.min(durationMs, ms));
      const updates = [];
      for (const line of lines) {
        const local = v => Math.max(line.startMs, Math.min(v, line.endMs));
        if (local(timeMs) === local(t)) continue;
        const tile = await load(line);
        if (token !== serial) return false;
        updates.push({line, tile});
      }
      for (const {line, tile} of updates) paint(tile, line, t, frame, w);
      timeMs = t;
      present(frame, t, updates.map(({line}) => line.box));
      return true;
    }
    return {durationMs, frame, seek, cancel() { ++serial; }, get timeMs() { return timeMs; }};
  }

  function mount(canvas, manifest, loadLine, onFrame = () => {}, onError = console.error) {
    const [w,h] = manifest.source.imageSize;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    let image, playing = false, rate = 1, request, clock, generation = 0;
    const roll = timeline(manifest, loadLine, (frame, t, boxes) => {
      image ??= new ImageData(frame, w, h);
      for (const box of boxes) ctx.putImageData(image, 0, 0, ...box);
      onFrame(t, playing);
    });

    function pause() {
      ++generation;
      playing = false;
      roll.cancel();
      cancelAnimationFrame(request);
      onFrame(roll.timeMs, false);
    }

    async function tick() {
      const now = performance.now();
      const token = generation;
      const target = Math.min(roll.durationMs, roll.timeMs + (now-clock)*rate);
      try {
        if (!await roll.seek(target) || token !== generation) return;
        if (target === roll.durationMs) return pause();
        // Do not spend a line's display time waiting for asynchronous decoding.
        const elapsed = performance.now() - now;
        clock = now + (elapsed > 16 ? elapsed : 0);
        request = requestAnimationFrame(tick);
      } catch (error) {
        if (token === generation) { pause(); onError(error); }
      }
    }

    async function play() {
      if (playing) return;
      const token = ++generation;
      if (roll.timeMs === roll.durationMs) await roll.seek(0);
      if (token !== generation) return;
      playing = true;
      onFrame(roll.timeMs, true);
      clock = performance.now();
      request = requestAnimationFrame(tick);
    }

    return {
      play, pause,
      seek(ms) { pause(); return roll.seek(ms); },
      setRate(value) { check(Number.isFinite(value) && value > 0, "Invalid rate"); rate = value; },
      get playing() { return playing; },
      get timeMs() { return roll.timeMs; },
      durationMs: roll.durationMs
    };
  }
  return {timeline, mount};
})();
if (typeof module !== "undefined") module.exports = InkPlayback;
else globalThis.InkPlayback = InkPlayback;
