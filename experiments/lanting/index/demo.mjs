import { readFileSync } from 'node:fs';
import { buildIndex } from './model.mjs';

const file = process.argv.slice(2).find(arg => arg !== '--json') ?? 'fixture.json';
const data = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const index = buildIndex(data);
const full = index.handoff();
const report = index.progress(285);

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(full, null, 2));
} else {
  console.log(data.source.title, data.source.fictional ? '（虛構測試）' : '（正文交接）');
  if (data.purpose) console.log(data.purpose);
  console.log(`已核 ${report.verifiedLines}/${report.rows.length} 行，${full.gaps.length} 處缺口，${full.steps.length} 段可播放`);
  console.table(report.rows.map(({ lineId, verified, known, mapped, gaps, timeMs, finished, segments }) => ({
    行: lineId, 已核: verified, 已知字次: known, 已標字次: mapped,
    推定毫秒: timeMs?.join('–') ?? '未知', '285ms 已播段數': segments ? finished + '/' + segments : '無筆段',
    缺口: gaps.map(g => g.reason).join('、')
  })));
  if (file === 'fixture.json') {
    console.log('甲的字次', index.lookup('甲').map(g => g.id));
    for (const id of ['g1', 'g2', 'g4']) {
      const { status, shown, steps } = index.plan(id);
      console.log(id, status, shown.map(g => g.id), steps.map(s => s.segmentId), '終點', steps.at(-1).points.at(-1));
    }
    console.log('285ms 跨行位置', report.cursor);
  }
}
