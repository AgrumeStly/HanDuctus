// Read one edition at a time. Times are inferred milliseconds from the start of the work.
function check(ok, reason) {
  if (!ok) throw new Error(reason);
}

const start = step => step.points[0][2];
const end = step => step.points.at(-1)[2];

function pointAt(points, ms) {
  const i = points.findIndex(p => p[2] >= ms);
  const [x, y, t] = points[i];
  if (ms === t) return points[i];
  const [a, b, previous] = points[i - 1];
  const ratio = (ms - previous) / (t - previous);
  return [a + (x - a) * ratio, b + (y - b) * ratio, ms];
}

function derive(step, cut) {
  if (!cut) return step;
  const [a, b] = cut.keepMs;
  const inner = step.points.filter(([, , t]) => a < t && t < b);
  return { ...step, cut, points: [pointAt(step.points, a), ...inner, pointAt(step.points, b)] };
}

export function buildIndex(data) {
  const { source, lines, strokes, derivatives = [] } = structuredClone(data);
  check(source.workId && source.versionId && source.scope === 'body' && source.timing === 'inferred',
    'Work, edition, body scope and inferred timing required');
  check(lines.length > 0, 'Missing columns. Record unknown columns as gaps');
  if (source.linesPerSheet) {
    const sheets = source.linesPerSheet.flatMap((count, i) => Array(count).fill(i + 1));
    check(lines.length === sheets.length && lines.every((line, i) => line.sheet === sheets[i]),
      'Column positions differ from the sheet record');
  }
  const [w, h] = source.imageSize ?? [];
  check(source.imageSize == null || (source.imageSize.length === 2 &&
    [w, h].every(n => Number.isSafeInteger(n) && n > 0)), 'Invalid image dimensions');
  const inside = (x, y) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < w && y < h;
  function validBox(box) {
    const [x, y, width, height] = box ?? [];
    return box?.length === 4 && inside(x, y) && box.every(Number.isInteger) &&
      width > 0 && height > 0 && x + width <= w && y + height <= h;
  }
  const ids = new Set();
  function register(id) {
    check(typeof id === 'string' && id && !ids.has(id), 'Missing or duplicate ID ' + id);
    ids.add(id);
  }

  const occurrences = [];
  const byId = new Map();
  const gaps = [];
  for (const [i, line] of lines.entries()) {
    register(line.id);
    check((line.role ?? 'body') === 'body', 'Column outside main text ' + line.id);
    check(typeof line.verified === 'boolean', 'Missing review status for ' + line.id);
    check((!line.box && line.occurrences.every(g => g.gap)) || validBox(line.box),
      'Invalid column bounds for ' + line.id);
    const gap = line.gap || (!line.occurrences.length && 'Unannotated column');
    if (gap) gaps.push({ lineId: line.id, reason: gap });
    for (const [j, g] of line.occurrences.entries()) {
      register(g.id);
      check(g.gap || (typeof g.text === 'string' && g.text.length > 0), 'Missing transcription for ' + g.id);
      const entry = { ...g, lineId: line.id, line: i + 1, position: j + 1, order: occurrences.length };
      occurrences.push(entry);
      byId.set(g.id, { entry, steps: [], cuts: new Map() });
      if (g.gap) {
        check(g.status == null, 'Extraction status on unannotated occurrence ' + g.id);
        gaps.push({ lineId: line.id, occurrenceId: g.id, reason: g.gap });
        if (!g.box) continue;
      }
      check(validBox(g.box), 'Invalid occurrence bounds for ' + g.id);
    }
    check(!line.verified || !gaps.some(g => g.lineId === line.id), 'Incomplete column marked as reviewed ' + line.id);
  }

  // Build the sequence once from strokes. Columns and occurrences reference the same segments.
  const timeline = [];
  const bySegment = new Map();
  const renderRows = new Map(lines.map(line => [line.id, { ...line, steps: [] }]));
  for (const stroke of strokes) {
    register(stroke.id);
    check(stroke.segments.length, 'Empty stroke ' + stroke.id);
    for (const [i, segment] of stroke.segments.entries()) {
      const { id, owners, points } = segment;
      register(id);
      check(owners.length && new Set(owners).size === owners.length &&
        owners.every(o => byId.has(o) && !byId.get(o).entry.gap), 'Invalid occurrence reference for ' + id);
      const lineIds = [...new Set(owners.map(o => byId.get(o).entry.lineId))];
      const renderLineId = segment.renderLineId ?? (lineIds.length === 1 ? lineIds[0] : null);
      check(lineIds.includes(renderLineId), 'Missing unique column for ' + id);
      const row = renderRows.get(renderLineId);
      const step = { strokeId: stroke.id, segmentId: id, owners, lineIds, renderLineId, points };
      check(points.length >= 2 && points.every(([x, y, t], k) =>
        points[k].length === 3 && inside(x, y) && Number.isSafeInteger(t) && (k ? t > points[k - 1][2] : t >= 0)),
        'Invalid coordinates or timing for ' + id);
      const [left, top, width, height] = row.box;
      check(points.every(([x, y]) => left <= x && x < left + width && top <= y && y < top + height),
        'Segment outside column bounds ' + id);
      const prev = timeline.at(-1);
      check(!prev || start(step) >= end(prev), 'Reversed or overlapping times at ' + id);
      check(!i || points[0].every((v, k) => v === prev.points.at(-1)[k]), 'Discontinuity within stroke ' + id);
      timeline.push(step);
      row.steps.push(step);
      bySegment.set(id, step);
      for (const owner of owners) byId.get(owner).steps.push(step);
    }
  }
  for (const cut of derivatives) {
    const target = byId.get(cut.occurrence);
    const step = bySegment.get(cut.segment);
    const [a, b] = cut.keepMs ?? [];
    check(target?.entry.status === 'approximate' && step?.owners.includes(cut.occurrence) &&
      !target.cuts.has(cut.segment) && cut.method === 'time-cut' &&
      Number.isSafeInteger(a) && Number.isSafeInteger(b) &&
      start(step) <= a && a < b && b <= end(step) && (a > start(step) || b < end(step)),
      'Invalid derived cut for ' + cut.segment);
    target.cuts.set(cut.segment, cut);
  }
  for (const { entry, steps, cuts } of byId.values()) {
    if (entry.gap) continue;
    const shared = steps.filter(s => s.owners.length > 1);
    const valid = (entry.status === 'independent' && !shared.length) ||
      (entry.status === 'approximate' && cuts.size && shared.every(s => cuts.has(s.segmentId))) ||
      (entry.status === 'connected-only' && shared.length);
    check(steps.length && valid, 'Extraction status inconsistent with segments for ' + entry.id);
  }

  function plan(first, last = first) {
    const whole = first === undefined && last === undefined;
    let a = whole ? 0 : byId.get(first)?.entry.order;
    let b = whole ? occurrences.length - 1 : byId.get(last)?.entry.order;
    check(whole || a <= b, 'Unknown or reversed occurrence range');
    const single = !whole && first === last;
    const status = single ? occurrences[a].status ?? 'unannotated' : whole ? 'whole' : 'range';
    const cuts = status === 'approximate' ? byId.get(first).cuts : null;
    // Extend the passage until all connected occurrences are included.
    if (!whole && !cuts) {
      let before;
      do {
        before = b - a;
        for (const g of occurrences.slice(a, b + 1)) {
          for (const step of byId.get(g.id).steps) {
            for (const owner of step.owners) {
              const n = byId.get(owner).entry.order;
              a = Math.min(a, n);
              b = Math.max(b, n);
            }
          }
        }
      } while (before !== b - a);
    }
    const shown = occurrences.slice(a, b + 1);
    const selected = new Set(shown.map(g => g.id));
    const steps = timeline.filter(s => s.owners.some(o => selected.has(o)))
      .map(s => derive(s, cuts?.get(s.segmentId)));
    const rows = whole ? lines : lines.slice(shown[0].line - 1, shown.at(-1).line);
    const visibleGaps = gaps.filter(g => g.occurrenceId ? selected.has(g.occurrenceId) :
      rows.some(row => row.id === g.lineId));
    return structuredClone({
      source, status, requested: whole ? null : [first, last], shown, steps, gaps: visibleGaps,
      pendingLines: rows.filter(row => !row.verified).map(row => row.id)
    });
  }

  const review = lines.map(line => ({
    lineId: line.id, sheet: line.sheet, verified: line.verified,
    known: line.occurrences.length, mapped: line.occurrences.filter(g => !g.gap).length,
    gaps: gaps.filter(g => g.lineId === line.id)
  }));

  // Column timing follows rendering ownership. References may cross columns. Gaps have no inferred times.
  function handoff() {
    const playable = [];
    for (const { id, box, steps } of renderRows.values()) {
      if (!steps.length) continue;
      const startMs = start(steps[0]);
      check(!playable.length || startMs >= playable.at(-1).endMs, 'Overlapping column intervals at ' + id);
      playable.push({ id, box, startMs, endMs: end(steps.at(-1)), segmentIds: steps.map(s => s.segmentId) });
    }
    return { ...plan(), lines: structuredClone(playable), review: structuredClone(review) };
  }

  function progress(ms = 0) {
    const active = timeline.find(s => start(s) <= ms && ms < end(s));
    const rows = review.map(row => {
      const { steps } = renderRows.get(row.lineId);
      return {
        ...row,
        timeMs: steps.length ? [start(steps[0]), end(steps.at(-1))] : null,
        finished: steps.filter(s => end(s) <= ms).length, segments: steps.length
      };
    });
    return structuredClone({
      rows, verifiedLines: rows.filter(r => r.verified).length, totalSegments: timeline.length,
      cursor: active ? { ...active, point: pointAt(active.points, ms) } : null
    });
  }

  return { plan, progress, handoff, lookup: text => structuredClone(occurrences.filter(g => g.text === text)) };
}
