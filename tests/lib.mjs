/* 사주 저장소 자동검사 — 공통 도구
   · 화면(index.html)에 적힌 서울 서버 주소·공개 키를 그대로 읽어 씁니다.
     공개 저장소에 비밀값은 두지 않습니다(브라우저용 anon 키뿐입니다).
   · 검사용 사람은 실존 인물이 아닌 가상 명식입니다(1990-05-15 10:30 서울). */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export const PERSON = {
  id: 'p1', name: '테스트', rel: '본인', sex: '남', cal: '양',
  date: '1990-05-15', hour: '10', min: '30', bplace: '서울', memo: ''
};
export const ROSTER = { v: 1, list: [PERSON] };

/* 가상 명식의 여덟 글자 — 산식이 바뀌면 이 값이 달라지므로 함께 검사합니다. */
export const PILLARS = ['경', '오', '신', '사', '경', '진', '신', '사'];

export function readCfg() {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/window\.SAJU_CFG\s*=\s*\{[^}]*\}/);
  if (!m) throw new Error('index.html 에서 window.SAJU_CFG 를 찾지 못했습니다');
  const url = (m[0].match(/url:\s*"([^"]+)"/) || [])[1];
  const key = (m[0].match(/key:\s*"([^"]+)"/) || [])[1];
  if (!url || !key) throw new Error('SAJU_CFG 의 url·key 를 읽지 못했습니다');
  return { url, key, html };
}

export function state(extra = {}) {
  return Object.assign({
    list: [Object.assign({}, PERSON)], sel: 'p1', view: 'view', edit: '', rel: '', q: '',
    sort: 'recent', dw: null, seun: null, month: null, cmp: '', deep: true,
    hideSecret: true, tlSort: 'asc', tlEdit: '', tlDraft: null, placeManual: false,
    form: null, qa: {}, gn: null
  }, extra);
}

export function homeState(extra = {}) {
  return Object.assign({
    self: 'p1', picking: false, sheet: false, newbook: false, prevId: '', rel: '',
    relOut: '', yfilter: '', draft: null, chat: null, diary: null, seen: ''
  }, extra);
}

/* 서울 서버 호출 — 브라우저와 같은 머리글(apikey·Authorization·Origin)로 부릅니다. */
export async function chartPost(body, opts = {}) {
  const { url, key } = readCfg();
  const t0 = Date.now();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: key,
      Authorization: 'Bearer ' + key,
      Origin: opts.origin || 'https://saju.gaonnarae.com'
    },
    body: JSON.stringify(body)
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* HTML 오류 페이지일 수 있습니다 */ }
  return { status: res.status, headers: res.headers, json, text, ms: Date.now() - t0 };
}

/* 화면 코드가 읽는 data-* 이름 — 손짓이 붙은 것들의 목록 */
export function handlerAttrs(...sources) {
  const set = new Set();
  for (const src of sources) {
    for (const m of src.matchAll(/data-[a-z0-9-]+/g)) set.add(m[0]);
  }
  return set;
}

/* HTML 안에서 '누를 수 있는 것'에 붙은 data-* 만 — 장식용(CSS) 속성은 뺍니다 */
export function interactiveAttrs(html) {
  const out = new Map();
  const re = /<(button|a|input|select|textarea|details|summary|label|form)\b([^>]*)>/gi;
  for (const m of html.matchAll(re)) {
    for (const a of m[2].matchAll(/data-([a-z0-9-]+)(?==)/g)) {
      const k = 'data-' + a[1];
      out.set(k, (out.get(k) || 0) + 1);
    }
  }
  return out;
}

/* 서버가 그린 명식표에서 여덟 글자 — <div class="sr-pil"><b>경</b><b>오</b>
   지장간(<div class="sr-jgs">)이 사이에 끼므로 한 주(柱) 안의 첫 두 b 만 씁니다. */
export function pillarsFrom(html) {
  const out = [];
  const re = /<div class="sr-pil[^"]*">([\s\S]*?)<\/div>/g;
  for (const m of html.matchAll(re)) {
    const bs = [...m[1].matchAll(/<b class="[a-z]+">([^<])(?:<[^>]*>)?<\/b>/g)].map(x => x[1]);
    if (bs.length >= 2) out.push(bs[0], bs[1]);
  }
  return out;
}

export function log(ok, name, detail) {
  console.log(`${ok ? '✅' : '❌'} ${name}${detail === undefined ? '' : ' — ' + detail}`);
  if (!ok) process.exitCode = 1;
  return ok;
}
