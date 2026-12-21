import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildIndex } from './model.mjs';

const load = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const fixture = () => load('fixture.json');
const ids = items => items.map(i => i.id);
const segments = plan => plan.steps.map(s => s.segmentId);

test('兩次甲可分別定位，版本間相同的字次 ID 不互相覆蓋', () => {
  const a = buildIndex(fixture());
  const b = fixture();
  b.source.versionId = 'fictional-version-b';
  b.lines[0].occurrences[0].box[0]++;
  assert.deepEqual(a.lookup('甲').map(g => [g.id, g.lineId, g.position, g.box]), [
    ['g1', 'l1', 1, [160, 10, 30, 30]], ['g2', 'l1', 2, [160, 70, 30, 40]]
  ]);
  assert.equal(a.plan('g1').status, 'independent');
  assert.deepEqual(segments(a.plan('g1')), ['s1']);
  assert.equal(buildIndex(b).plan('g1').source.versionId, 'fictional-version-b');
  assert.equal(a.plan('g1').shown[0].box[0], 160);
});

test('整篇按原時間只排一次跨字、跨行筆段，乙分屬兩次落筆', () => {
  const full = buildIndex(fixture()).handoff();
  assert.deepEqual(segments(full), ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']);
  assert.deepEqual(full.lines.flatMap(l => l.segmentIds), segments(full));
  assert.deepEqual(full.steps[2].lineIds, ['l1', 'l2']);
  assert.equal(full.steps[2].renderLineId, 'l1');
  assert.deepEqual(full.steps.filter(s => s.owners.includes('g3')).map(s => s.strokeId),
    ['p2', 'p2', 'p3', 'p3']);
  assert.deepEqual(full.lines.map(l => [l.id, l.startMs, l.endMs]), [
    ['l1', 0, 350], ['l2', 350, 700], ['l4', 750, 850]
  ]);
});

test('近似單字沿原時間插值，保留中間點、處理記錄與底本對照', () => {
  const data = fixture();
  const index = buildIndex(data);
  const original = index.plan();
  const derived = index.plan('g2');
  assert.equal(derived.status, 'approximate');
  assert.deepEqual(ids(derived.shown), ['g2']);
  assert.deepEqual(segments(derived), ['s2', 's3']);
  assert.deepEqual(derived.steps[1].cut, data.derivatives[0]);
  assert.deepEqual(derived.steps[1].points, [[180, 100, 250], [170, 90, 270], [160, 75, 285]]);
  derived.steps[0].points[0][0] = 0;
  derived.steps[1].cut.keepMs[0] = 0;
  assert.deepEqual(index.plan(), original);
  assert.deepEqual(data, fixture());
  assert.deepEqual(index.plan('g2', 'g4').steps, original.steps.slice(1, 7));
});

test('丙經乙連到第二個甲，向前擴兩次，前後獨立字都不帶入', () => {
  const index = buildIndex(fixture());
  const group = index.plan('g4');
  assert.equal(group.status, 'connected-only');
  assert.deepEqual(group.requested, ['g4', 'g4']);
  assert.deepEqual(ids(group.shown), ['g2', 'g3', 'g4']);
  assert.deepEqual(segments(group), ['s2', 's3', 's4', 's5', 's6', 's7']);
  assert.deepEqual(index.plan('g2', 'g3').shown, group.shown);
  assert.deepEqual(index.plan('g3').steps, group.steps);
  assert.throws(() => index.plan('g4', 'g1'), /逆序/);
  assert.throws(() => index.plan('missing'), /未知/);
});

test('行進度、落筆邊界與提筆空檔可回溯，播完不改核驗進度', () => {
  const index = buildIndex(fixture());
  const { rows, cursor } = index.progress(285);
  assert.deepEqual(cursor.point, [160, 75, 285]);
  assert.equal(cursor.segmentId, 's3');
  assert.deepEqual(cursor.owners, ['g2', 'g3']);
  assert.deepEqual(rows.map(r => [r.finished, r.segments]), [[2, 3], [0, 4], [0, 0], [0, 1]]);
  assert.equal(index.progress(350).cursor.segmentId, 's4');
  assert.equal(index.progress(420).cursor, null);
  const done = index.progress(850);
  assert.equal(done.cursor, null);
  assert.equal(done.verifiedLines, 2);
  assert.equal(done.rows[2].timeMs, null);
  assert.equal(done.rows.reduce((n, r) => n + r.finished, 0), done.totalSegments);
});

test('跨缺行選段與已知缺字分別記錄，既不補時也不補筆', () => {
  const data = fixture();
  data.lines[3].occurrences.push({ id: 'g6', text: '戊', gap: '只知釋文' });
  const index = buildIndex(data);
  assert.deepEqual(index.plan('g4', 'g5').gaps.map(g => g.lineId), ['l3']);
  assert.equal(index.plan('g6').status, 'unannotated');
  assert.deepEqual(index.plan('g6').steps, []);
  assert.deepEqual(index.plan('g6').gaps, [{ lineId: 'l4', occurrenceId: 'g6', reason: '只知釋文' }]);
  const row = index.progress().rows.at(-1);
  assert.deepEqual([row.known, row.mapped], [2, 1]);
  assert.deepEqual(index.plan().pendingLines, ['l3', 'l4']);
});

test('神龍本待核清單依分紙著錄留行，不猜字數，沒有虛構筆段或時間', () => {
  const data = load('shenlong.json');
  const index = buildIndex(data);
  const manifest = index.handoff();
  assert.equal(manifest.source.fictional, false);
  assert.equal(manifest.source.scope, 'body');
  assert.equal(manifest.gaps.length, data.source.linesPerSheet.reduce((sum, n) => sum + n));
  assert.deepEqual([manifest.lines, manifest.shown, manifest.steps], [[], [], []]);
  assert.equal(index.progress().verifiedLines, 0);
  assert.ok(index.progress().rows.every(r => r.timeMs === null));
  data.lines.pop();
  assert.throws(() => buildIndex(data), /分紙/);
});

test('拒絕重複、斷鏈、倒序、假核驗與混入非正文', () => {
  function reject(change, pattern) {
    const data = fixture();
    change(data, data.strokes[1].segments[1]);
    assert.throws(() => buildIndex(data), pattern);
  }
  reject((_, s) => { s.id = 's1'; }, /重複/);
  reject((_, s) => { s.owners = ['不存在']; }, /關聯/);
  reject((_, s) => { delete s.renderLineId; }, /唯一所屬行/);
  reject((_, s) => { s.points[0][0]++; }, /不連續/);
  reject((_, s) => { s.points[0][2]--; }, /倒退/);
  reject((_, s) => { s.points[1][0] = 10; }, /所屬行框/);
  reject(d => { d.derivatives[0].keepMs[1] = 360; }, /切點/);
  reject(d => { d.derivatives = []; }, /提取狀態/);
  reject(d => { d.lines[2].verified = true; }, /有缺口/);
  reject(d => { d.lines[0].role = 'seal'; }, /非正文/);
  reject(d => { d.lines[0].role = 'colophon'; }, /非正文/);
});
