/* 브라우저 검사 — 실제 Chromium, 실제 서울 서버
   390×844 휴대폰 화면에서
     ① 콘솔 오류 0건
     ② 명식 여덟 글자가 그려진다
     ③ '검증 보기' → 사건 타임라인(#sr-past)으로 직행
     ④ '🔍 크게 보기' → 모달이 열리고 제목·그림이 맞고 Esc 로 닫힌다
   ①~④ 중 하나라도 어긋나면 붉어집니다. */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { ROOT, ROSTER, PILLARS, log } from './lib.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon'
};

function serve() {
  const server = createServer(async (req, res) => {
    try {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      let p = join(ROOT, url === '/' ? 'index.html' : url);
      if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      const st = await stat(p).catch(() => null);
      if (!st || st.isDirectory()) { res.writeHead(404); return res.end('not found'); }
      const body = await readFile(p);
      res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
      res.end(body);
    } catch (e) {
      res.writeHead(500); res.end(String(e));
    }
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const pw = await import('playwright').catch(() => import('playwright-core'));
const server = await serve();
const port = server.address().port;
const base = `http://127.0.0.1:${port}/index.html`;
const logs = [];
let failed = 0;
const check = (ok, name, detail) => { if (!log(ok, name, detail)) failed++; };

const browser = await pw.chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox']
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR'
  });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') logs.push('console: ' + m.text().slice(0, 300)); });
  page.on('pageerror', e => logs.push('pageerror: ' + String(e).slice(0, 300)));
  await page.addInitScript(([roster]) => {
    try {
      localStorage.setItem('saju_roster_v1', roster);
      localStorage.setItem('saju_self_id', 'p1');
      localStorage.setItem('saju_home_seen', '1');
    } catch (e) { }
  }, [JSON.stringify(ROSTER)]);

  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });

  /* ② 명식 — 서버 왕복이 끝나기를 기다립니다 */
  await page.waitForSelector('.emph34-bt[data-emph="yong"]', { state: 'attached', timeout: 90000 });
  await page.waitForTimeout(1200);
  const pills = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#sr-main .sr-pil').forEach(p => {
      const bs = [...p.querySelectorAll('b')].slice(0, 2).map(b => b.textContent.trim());
      if (bs.length === 2) out.push(bs[0], bs[1]);
    });
    return out;
  });
  check(pills.join('') === PILLARS.join(''), '명식 여덟 글자', pills.join(' ') || '(없음)');

  /* ③ 검증 보기 → 사건 타임라인 */
  await page.click('.srt-basis > summary').catch(() => { });
  await page.waitForTimeout(400);
  const vbtn = await page.$('.emph34-bt[data-emph="yong"]');
  check(!!vbtn, "검증 보기 단추 찾음");
  if (vbtn) {
    await vbtn.click();
    await page.waitForSelector('#sr-past', { timeout: 30000 }).catch(() => { });
    await page.waitForTimeout(1200);
    const info = await page.evaluate(() => {
      const el = document.getElementById('sr-past');
      const deep = document.getElementById('sr-deep');
      const r = el && el.getBoundingClientRect();
      return {
        found: !!el, deepOpen: deep ? deep.open : null,
        top: r ? Math.round(r.top) : null, vh: window.innerHeight,
        inView: r ? (r.top < window.innerHeight - 60 && r.bottom > 0) : false,
        head: el && el.querySelector('h3') ? el.querySelector('h3').textContent.trim() : ''
      };
    });
    check(info.found && info.deepOpen && info.inView, '검증 보기 → 사건 타임라인 직행',
      JSON.stringify(info));
    check(/타임라인/.test(info.head), '타임라인 제목 확인', info.head);
  }

  /* ④ 그림 크게 보기 */
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  await page.waitForTimeout(400);
  const target = await page.evaluateHandle(() => {
    const list = [...document.querySelectorAll('[data-srview]')];
    return list.find(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) || null;
  });
  const el = target.asElement();
  check(!!el, '크게 보기 단추(보이는 것) 찾음');
  if (el) {
    const want = await el.getAttribute('data-vtitle');
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await el.click();
    await page.waitForSelector('.sr-view', { timeout: 10000 }).catch(() => { });
    const got = await page.evaluate(() => {
      const v = document.querySelector('.sr-view');
      if (!v) return null;
      const img = v.querySelector('.sr-view-img');
      return {
        title: (v.querySelector('.sr-view-tx b') || {}).textContent || '',
        src: img ? img.getAttribute('src') : '',
        natural: img ? img.naturalWidth : 0,
        lock: document.body.classList.contains('sr-view-on')
      };
    });
    check(!!got && got.title.trim() === String(want).trim(), '모달 제목이 data-vtitle 과 같음',
      got ? got.title : '(모달 없음)');
    check(!!got && got.natural > 0, '모달 그림이 실제로 열림', got ? got.src + ' (' + got.natural + 'px)' : '');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const open = await page.evaluate(() => !!document.querySelector('.sr-view'));
    check(!open, 'Esc 로 닫힘', open ? '아직 열려 있음' : 'ok');
  }

  /* ① 콘솔 오류 */
  check(logs.length === 0, '콘솔 오류 0건', logs.slice(0, 4).join(' | ') || '0건');
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`\n브라우저 검사 실패 ${failed}건`);
  process.exit(1);
}
console.log('\n브라우저 검사 통과');
