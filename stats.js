/* ═══════════════════════════════════════════════════════════════════════
   ☯ 사주도사 — 방문·유입 집계 (2026-12-10)

   [무엇을 하나]
     · 첫 화면이 뜰 때 한 번, 어디서 들어왔는지(utm_source 또는 바로 앞 주소)를
       살펴 'visit' 한 건을 서울 서버에 알립니다 — 한 탭에서 한 번만.
     · 사람이 사주를 저장하거나 설치 안내를 누르면 그 사실도 숫자로만 알립니다.

   [지키는 것]
     · 개인정보를 보내지 않습니다 — 생년월일·이름·쿠키·기기 정보를 담지 않고,
       주소에 붙은 utm_source 이름과 화면 안 사건 이름만 보냅니다.
     · 첫 화면을 붙잡지 않습니다 — 기다리지 않고(fire-and-forget, keepalive)
       보낸 뒤 잊습니다. 집계가 늦거나 실패해도 화면·계산은 그대로입니다.
     · 피클 미니앱(CFG.mini) 안에서는 외부로 나가지 않습니다 — 미니앱의 서버
       프록시가 이미 서울 chart 를 지나므로 거기서 'miniapp' 으로 셉니다.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var CFG = window.SAJU_CFG || {};
  var URL_ = CFG.url || '';
  var KEY = CFG.key || '';
  var MINI = !!CFG.mini;

  var K_SRC = 'saju_src_v1';        /* 이 탭의 유입처 */
  var K_SENT = 'saju_visit_v1';     /* 이 탭에서 visit 을 이미 보냈는지 */

  /* 바로 앞 주소(hostname) → 유입처 이름 */
  var HOSTS = [
    [/^dongssi\.gaonnarae\.com$/, 'dongssi'],
    [/^marketing\.gaonnarae\.com$/, 'marketing'],
    [/^(www\.)?gaonnarae\.com$/, 'gaonnarae'],
    [/^saju\.gaonnarae\.com$/, 'saju'],
    [/^(www\.)?mujusang\.github\.io$/, 'github'],
    [/^(m\.)?(cafe\.)?daum\.net$/, 'daum'],
    [/^(m\.)?(cafe\.)?naver\.com$/, 'naver'],
    [/^(www\.)?google\./, 'google'],
    [/^(www\.)?instagram\.com$/, 'instagram'],
    [/^(www\.)?threads\.(net|com)$/, 'threads'],
    [/^(www\.)?youtube\.com$|^youtu\.be$/, 'youtube'],
    [/^(www\.)?facebook\.com$|^l\.facebook\.com$/, 'facebook'],
    [/^(www\.)?tiktok\.com$/, 'tiktok'],
    [/\.blog\.naver\.com$|\.tistory\.com$|^brunch\.co\.kr$/, 'blog'],
    [/^(www\.)?x\.com$|^t\.co$/, 'x']
  ];

  function norm(v) {
    v = String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, '-');
    if (!v) return '';
    if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(v)) return 'other';
    return v;
  }

  /* 주소창의 utm_source (URLSearchParams 없이도 되게 직접 읽습니다) */
  function utmSource() {
    try {
      var q = String((window.location && window.location.search) || '');
      var m = /[?&]utm_source=([^&#]*)/i.exec(q);
      if (!m) return '';
      return norm(decodeURIComponent(m[1]).replace(/\+/g, ' '));
    } catch (e) { return ''; }
  }

  function refSource() {
    var r = '';
    try { r = document.referrer || ''; } catch (e) { r = ''; }
    if (!r) return '';
    var host = '';
    try { host = new URL(r).hostname.toLowerCase(); } catch (e) {
      var m = /^https?:\/\/([^\/?#]+)/i.exec(r);
      host = m ? String(m[1]).toLowerCase() : '';
    }
    if (!host) return '';
    for (var i = 0; i < HOSTS.length; i++) if (HOSTS[i][0].test(host)) return HOSTS[i][1];
    return 'referral';
  }

  function sget(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } }

  /* 유입처 정하기 — 이번 주소의 utm > 이 탭에서 이미 정한 값 > 바로 앞 주소 > direct */
  var SRC = '';
  if (!MINI) {
    var u = utmSource();
    if (u) { SRC = u; sset(K_SRC, u); }
    else SRC = sget(K_SRC) || refSource() || 'direct';
    if (!sget(K_SRC)) sset(K_SRC, SRC);
  }

  function send(event, keepalive) {
    if (MINI || !URL_ || !KEY) return;
    try {
      var body = JSON.stringify({ op: 'stats', event: event, source: SRC });
      fetch(URL_, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        keepalive: !!keepalive,
        headers: {
          'Content-Type': 'application/json',
          'apikey': KEY,
          'Authorization': 'Bearer ' + KEY
        },
        body: body
      }).catch(function () { });
    } catch (e) { }
  }

  if (!MINI) {
    if (!sget(K_SENT)) { sset(K_SENT, '1'); send('visit', true); }
    /* 홈 화면에 추가·공유 안내를 누른 것 — 아직 넣지 않았으면 사람이 밖으로 나가는 길목입니다.
       설치 단추는 둘입니다: 화면에 원래 있던 #pwa-install 과 홈에서 saju.js 가 만드는 #pwa-hero.
       둘 다 class="pwa-install" 이라 class 로 잡습니다. */
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest('.pwa-install, [data-ex="share"]')) send('funnel_click', true);
    }, true);
  }

  window.SAJU_STATS = {
    src: SRC,
    event: function (name) { send(String(name || ''), true); }
  };
})();
