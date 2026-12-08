/* data-* 단추 ↔ 손짓 1:1 대조
   ① 이 저장소 화면(index.html)에 붙은 data-*
   ② 서울 서버가 그려 주는 화면(panel·detail·home)에 붙은 data-*
   를 모아, saju.js·cloud.js 가 읽는 이름과 하나씩 맞춰 봅니다.
   서버가 새 단추를 그렸는데 껍데기가 손짓을 안 붙이면 여기서 붉어집니다. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, chartPost, state, homeState, handlerAttrs, interactiveAttrs, readCfg, log } from './lib.mjs';

readCfg();
const js = readFileSync(join(ROOT, 'saju.js'), 'utf8');
const cloud = (() => { try { return readFileSync(join(ROOT, 'cloud.js'), 'utf8'); } catch { return ''; } })();
const page = readFileSync(join(ROOT, 'index.html'), 'utf8');
const handlers = handlerAttrs(js, cloud);

let failed = 0;
const check = (ok, name, detail) => { if (!log(ok, name, detail)) failed++; };

function compare(label, html) {
  const attrs = interactiveAttrs(html);
  const missing = [...attrs.keys()].filter(k => !handlers.has(k));
  check(missing.length === 0, `${label} — 누를 수 있는 data-* 손짓 있음`,
    missing.length ? '손짓 없음: ' + missing.join(', ') : attrs.size + '종 모두 연결');
  return attrs;
}

compare('index.html', page);

const panel = await chartPost({ mode: 'panel', lang: 'ko', state: state({ deep: false }), home: homeState() });
compare('서버 panel', (panel.json && panel.json.html) || '');

const detail = await chartPost({ mode: 'detail', lang: 'ko', state: state(), home: homeState() });
compare('서버 detail', (detail.json && detail.json.html) || '');

const home = await chartPost({ mode: 'home', lang: 'ko', state: state(), home: homeState() });
compare('서버 home', (home.json && home.json.html) || '');

/* 반대 방향 — 화면에 다시 그려지지 않는 유령 손짓이 늘지 않았는지(참고용, 실패로 보지 않음) */
const drawn = new Set([...interactiveAttrs(page).keys()]);
for (const r of [panel, detail, home]) {
  for (const k of interactiveAttrs((r.json && r.json.html) || '').keys()) drawn.add(k);
}
const ghosts = [...handlers].filter(k => k.startsWith('data-sr') || k.startsWith('data-emph') || k.startsWith('data-srview'))
  .filter(k => !drawn.has(k));
if (ghosts.length) console.log('ℹ️  화면에 안 나오는 손짓(참고):', ghosts.join(', '));

if (failed) {
  console.error(`\n손짓 대조 실패 ${failed}건`);
  process.exit(1);
}
console.log('\n손짓 대조 통과');
