/* 서울 서버(chart) 실호출 검사 — 계산·CORS·응답 시간
   브라우저가 쓰는 공개 anon 키만 씁니다. 비밀 키는 두지 않습니다. */

import { chartPost, state, homeState, readCfg, pillarsFrom, PILLARS, log } from './lib.mjs';

const { url } = readCfg();
console.log('서버:', url);

let failed = 0;
const check = (ok, name, detail) => { if (!log(ok, name, detail)) failed++; };

/* 1) 명단 패널 — 화면 HTML 이 오는지 */
const panel = await chartPost({ mode: 'panel', lang: 'ko', state: state({ deep: false }), home: homeState() });
check(panel.status === 200, 'panel 응답 200', panel.status + ' · ' + panel.ms + 'ms');
check(!!(panel.json && panel.json.ok && typeof panel.json.html === 'string' && panel.json.html.length > 2000),
  'panel HTML 수신', panel.json && panel.json.html ? panel.json.html.length + '자' : '없음');
check(!!(panel.json && panel.json.engine), '엔진 해시 표시', panel.json && panel.json.engine ? panel.json.engine.slice(0, 12) + '…' : '없음');

/* 2) 상세 — 여덟 글자 계산 */
const detail = await chartPost({ mode: 'detail', lang: 'ko', state: state(), home: homeState() });
check(detail.status === 200 && detail.json && detail.json.ok, 'detail 응답', detail.status + ' · ' + detail.ms + 'ms');
const html = (detail.json && detail.json.html) || '';
const pills = pillarsFrom(html);
check(pills.join('') === PILLARS.join(''), '명식 계산 (가상 1990-05-15 10:30 서울)',
  pills.join(' ') + ' / 기대 ' + PILLARS.join(' '));

/* 3) 첫 화면(home) — 카드의 '검증 보기'·'크게 보기' 단추가 실려 오는지 */
const home = await chartPost({ mode: 'home', lang: 'ko', state: state(), home: homeState() });
const hh = (home.json && home.json.html) || '';
check(home.status === 200 && home.json && home.json.ok && hh.length > 10000, 'home 응답', hh.length + '자');
check(hh.includes('data-emph="yong"'), '첫 화면에 검증 보기 단추(data-emph=yong)');
check(/data-emph="birth"/.test(hh), '첫 화면에 확인·수정 단추(data-emph=birth)');

/* 4) 크게 보기 단추와 그 그림 주소가 detail 안에 있는지 */
const vw = [...html.matchAll(/data-srview="1"[^>]*data-vsrc="([^"]+)"/g)].map(m => m[1]);
check(vw.length >= 6, '크게 보기 단추 6곳 이상', vw.length + '곳');
check(vw.every(s => /^assets\/scenes\/[\w-]+\.(webp|jpg|png)$/.test(s)), '그림 주소 형식', vw.slice(0, 3).join(', '));

/* 5) CORS — 앞문 주소에서 부를 수 있어야 합니다 */
const acao = panel.headers.get('access-control-allow-origin') || '';
check(acao === '*' || acao.includes('saju.gaonnarae.com'), 'CORS 허용', acao || '(없음)');
const pre = await fetch(url, {
  method: 'OPTIONS',
  headers: {
    Origin: 'https://saju.gaonnarae.com',
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type,apikey,authorization'
  }
});
const pacao = pre.headers.get('access-control-allow-origin') || '';
check(pre.status < 400 && (pacao === '*' || pacao.includes('saju.gaonnarae.com')), 'CORS 사전요청', pre.status + ' · ' + pacao);

/* 6) 응답 시간 — 앱이 25초에 끊습니다 */
check(Math.max(panel.ms, detail.ms, home.ms) < 20000, '응답 20초 이내',
  [panel.ms, detail.ms, home.ms].join(' / ') + 'ms');

/* 7) 잘못된 요청을 조용히 넘기지 않는지 */
const bad = await chartPost({ mode: 'nope', lang: 'ko', state: state(), home: homeState() });
check(bad.status >= 400 || (bad.json && bad.json.ok === false), '모르는 mode 는 오류로', bad.status);

if (failed) {
  console.error(`\n서버 검사 실패 ${failed}건`);
  process.exit(1);
}
console.log('\n서버 검사 통과');
