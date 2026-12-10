/* ═══════════════════════════════════════════════════════════════════════
   ☯ 사주명리 — 화면 껍데기 (44차 · 2026-12-05)

   [바뀐 것]
     계산(만세력·3축 산식)과 해설 문안·자료는 서울 서버에서 만듭니다.
     이 파일에는 **그리기와 손짓**만 남습니다.
       · 웹판은 명단·설정·일기를 이 브라우저(localStorage)에만 저장합니다.
       · 피클 미니앱 판은 명단을 api/roster, 대화·일기·보관함·설정을
         api/personal 에 사람(X-User)별로 저장합니다 — 공용 localStorage 에는
         개인 상태를 하나도 두지 않습니다(초대받은 사람은 빈 화면에서 시작).
       · 화면 HTML 은 서버가 만들어 보내고, 여기서는 받아 끼우기만 합니다.
       · 서버에 보내는 것은 화면을 그리는 데 필요한 값뿐이고, 서버는
         아무것도 저장하지 않습니다.

   [통신] POST {API_URL}
     mode: panel | detail | form | list | home | qa | gn | report | meta | tr | tl | card
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── 0. 설정 ─────────────────────────────────────────────────────── */
  var CFG = window.SAJU_CFG || {};
  var API_URL = CFG.url || 'https://tygoqtirwodclwdnyfaw.supabase.co/functions/v1/chart';
  var API_KEY = CFG.key || '';
  var IS_MINI = !!CFG.mini;
  /* 유입처 — 방문·사용량 집계에만 씁니다(stats.js 가 정합니다. 없으면 direct) */
  var SRC = (window.SAJU_STATS && window.SAJU_STATS.src) || (IS_MINI ? 'miniapp' : 'direct');

  var K = {
    roster: 'saju_roster_v1', lang: 'saju_lang', self: 'saju_self_id',
    diary: 'saju_diary_v1', chat: 'saju_chat_v1', arch: 'saju_dosa_archive_v1',
    past: 'saju_chat_past_v1',
    born: 'saju_home_seen', secret: 'saju_secret_hide', tl: 'saju_tl_sort', jargon: 'saju_jargon'
  };
  var SR_RELS = ['본인', '가족', '지인', '상담', '직원', '기타'];
  /* 서울 서버 보관(2단계) — cloud.js 가 없으면 아무 일도 하지 않습니다 */
  var CLOUD = {
    touch: function (w) { try { if (window.SAJU_CLOUD) window.SAJU_CLOUD.touch(w); } catch (e) { } },
    removedChart: function (id) { try { if (window.SAJU_CLOUD) window.SAJU_CLOUD.removedChart(id); } catch (e) { } }
  };
  var SR_LANGS = [
    { v: 'ko', n: '한국어' }, { v: 'en', n: 'English' }, { v: 'ja', n: '日本語' },
    { v: 'zh-CN', n: '简体中文' }, { v: 'zh-TW', n: '繁體中文' },
    { v: 'vi', n: 'Tiếng Việt' }, { v: 'es', n: 'Español' }, { v: 'fr', n: 'Français' }
  ];
  /* 48차 — 새 대화·지난 대화의 짧은 문구 (화면 언어를 따릅니다) */
  var L8 = {
    ko: { nchat: '새 대화를 시작했습니다 — 이전 대화는 「지난 대화」에 남겨 두었습니다', nempty: '이미 새 대화입니다 — 무엇이든 물어 보십시오',
          lkeep: '이전 대화는 「지난 대화」에 남겼습니다', pdel: '지난 대화({when} · {n}문답)를 지웁니다. 되돌릴 수 없습니다.',
          pdelok: '지난 대화를 지웠습니다', pcopy: '지난 대화를 복사했습니다', del: '지우기' },
    en: { nchat: 'Started a new chat — the earlier one is kept under Past chats', nempty: 'This is already a new chat — ask anything',
          lkeep: 'the earlier chat is kept under Past chats', pdel: 'Delete the past chat ({when} · {n} Q&A)? This cannot be undone.',
          pdelok: 'Past chat deleted', pcopy: 'Past chat copied', del: 'Delete' },
    ja: { nchat: '新しい会話を始めました — 前の会話は「過去の会話」に残しています', nempty: 'すでに新しい会話です — 何でも聞いてください',
          lkeep: '前の会話は「過去の会話」に残しました', pdel: '過去の会話（{when} · {n}問答）を削除します。元に戻せません。',
          pdelok: '過去の会話を削除しました', pcopy: '過去の会話をコピーしました', del: '削除' },
    'zh-CN': { nchat: '已开始新对话 — 之前的对话保存在「过往对话」中', nempty: '已是新对话 — 想问什么都可以',
          lkeep: '之前的对话保存在「过往对话」中', pdel: '删除过往对话（{when} · {n}问答）？无法恢复。',
          pdelok: '已删除过往对话', pcopy: '已复制过往对话', del: '删除' },
    'zh-TW': { nchat: '已開始新對話 — 之前的對話保存在「過往對話」中', nempty: '已是新對話 — 想問什麼都可以',
          lkeep: '之前的對話保存在「過往對話」中', pdel: '刪除過往對話（{when} · {n}問答）？無法復原。',
          pdelok: '已刪除過往對話', pcopy: '已複製過往對話', del: '刪除' },
    vi: { nchat: 'Đã bắt đầu cuộc trò chuyện mới — cuộc trước được giữ ở mục Trò chuyện trước', nempty: 'Đây đã là cuộc trò chuyện mới — cứ hỏi bất cứ điều gì',
          lkeep: 'cuộc trò chuyện trước được giữ ở mục Trò chuyện trước', pdel: 'Xóa cuộc trò chuyện trước ({when} · {n} hỏi đáp)? Không thể hoàn tác.',
          pdelok: 'Đã xóa cuộc trò chuyện trước', pcopy: 'Đã sao chép cuộc trò chuyện trước', del: 'Xóa' },
    es: { nchat: 'Nueva conversación iniciada — la anterior queda en Conversaciones anteriores', nempty: 'Ya es una conversación nueva — pregunta lo que quieras',
          lkeep: 'la conversación anterior queda en Conversaciones anteriores', pdel: '¿Borrar la conversación anterior ({when} · {n} preguntas)? No se puede deshacer.',
          pdelok: 'Conversación anterior borrada', pcopy: 'Conversación anterior copiada', del: 'Borrar' },
    fr: { nchat: 'Nouvelle conversation commencée — la précédente reste dans Conversations passées', nempty: 'C’est déjà une nouvelle conversation — posez votre question',
          lkeep: 'la conversation précédente reste dans Conversations passées', pdel: 'Supprimer la conversation passée ({when} · {n} échanges) ? Action irréversible.',
          pdelok: 'Conversation passée supprimée', pcopy: 'Conversation passée copiée', del: 'Supprimer' }
  };
  function tx(k, rep) {
    var m = L8[LANG] || L8.en;
    var s = m[k] || (L8.ko[k] || '');
    if (rep) { for (var r in rep) { s = s.split('{' + r + '}').join(String(rep[r])); } }
    return s;
  }


  /* ── 1. 상태 ─────────────────────────────────────────────────────── */
  var SR = {
    list: [], loaded: false, sel: '', cmp: '', q: '', rel: '', view: 'view', edit: '',
    dw: null, seun: null, month: null, msg: '', form: null, placeManual: false, deep: false,
    qa: {}, gn: null, sort: 'recent', tlEdit: '', tlDraft: null,
    hideSecret: (function () { try { return IS_MINI ? true : (localStorage.getItem(K.secret) !== '0'); } catch (e) { return true; } })(),
    tlSort: (function () { try { return IS_MINI ? 'asc' : (localStorage.getItem(K.tl) === 'desc' ? 'desc' : 'asc'); } catch (e) { return 'asc'; } })()
  };
  var SRS = {
    self: '', picking: false, sheet: false, newbook: false, prevId: '',
    diary: null, chat: null, past: null, draft: null, rel: '', relOut: '', yfilter: '', seen: '',
    reveal: false, expanded: false, busy: false
  };
  var LANG = 'ko';
  var TR = {};                 /* 번역 캐시 — 서버가 준 것만 */
  var BUSY = {};               /* 화면별 요청 중 표시 */
  var LAST = { panel: '', home: '' };
  var EMPH_GO = '';            /* 서랍을 그린 뒤 내려갈 자리 (sr-basis · sr-retro) */

  /* ── 2. 작은 도구 ────────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function uid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function nowISO() { return new Date().toISOString(); }
  function pad2(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  function todayStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function toast(t, err) {
    var el = document.getElementById('toast');
    if (!el) { return; }
    el.textContent = String(t || '');
    el.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.className = 'toast'; }, 2600);
  }
  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; }
  }
  function unstore(k) { try { localStorage.removeItem(k); } catch (e) { } }
  /* 확인 — 미니앱 화면에는 브라우저 confirm() 창이 없으므로 직접 그립니다 */
  function askConfirm(msg, okLabel) {
    return new Promise(function (resolve) {
      var w = document.createElement('div');
      w.className = 'pwa-wrap'; w.id = 'ask-wrap';
      w.innerHTML = '<div class="pwa-sheet ask-sheet" role="dialog"><p class="ask-msg">' + esc(msg) + '</p>' +
        '<div class="ask-bt"><button type="button" class="btn mini" data-ask="0">취소</button>' +
        '<button type="button" class="btn primary" data-ask="1">' + esc(okLabel || '계속') + '</button></div></div>';
      document.body.appendChild(w);
      var done = function (v) { try { w.parentNode && w.parentNode.removeChild(w); } catch (e) { } resolve(v); };
      w.addEventListener('click', function (ev) {
        if (ev.target === w) { done(false); return; }
        var b = ev.target.closest ? ev.target.closest('[data-ask]') : null;
        if (b) done(b.getAttribute('data-ask') === '1');
      });
    });
  }
  function flash(id) { var el = document.getElementById(id); if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { } } }

  /* ── 3. 저장소 ───────────────────────────────────────────────────── */
  function srNorm(o) {
    o = o || {};
    var hr = String(o.hour == null ? '' : o.hour).replace(/[^0-9]/g, '');
    var h = hr === '' ? '' : String(Math.max(0, Math.min(23, parseInt(hr, 10))));
    var mi = String(o.min == null ? '' : o.min).replace(/[^0-9]/g, '').slice(0, 2);
    return {
      id: String(o.id || uid()), demo: (o.demo ? 1 : ''),
      cid: String(o.cid || ''),            /* 서울 서버 saju_charts 줄 id (2단계) */
      name: String(o.name || '').slice(0, 40),
      rel: SR_RELS.indexOf(o.rel) >= 0 ? o.rel : '지인',
      sex: (o.sex === '남' || o.sex === '여') ? o.sex : '',
      cal: (o.cal === '음') ? '음' : '양',
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(o.date || '')) ? o.date : '',
      leap: (o.leap === '윤') ? '윤' : '',
      hour: h, min: (mi === '' || h === '') ? '' : String(Math.min(59, parseInt(mi || '0', 10))),
      bplace: String(o.bplace || ''), blon: String(o.blon || ''), btz: String(o.btz || ''),
      sajuManual: String(o.sajuManual || '').replace(/[\s,·ㆍ.\-]+/g, ''),
      memo: String(o.memo || ''), events: String(o.events || ''),
      early: (o.early === '1' || o.early === true || o.early === 1) ? '1' : '',
      tl: Array.isArray(o.tl) ? o.tl.slice(0, 200) : [],
      relCustom: (o.rel === '기타') ? String(o.relCustom || '').trim().slice(0, 20) : '',
      secret: (o.secret === true || o.secret === 1 || o.secret === '1' || o.secret === 'true') ? 1 : '',
      ysFix: (o.ysFix && String((o.ysFix || {}).oh || '') && ['목', '화', '토', '금', '수'].indexOf(String(o.ysFix.oh)) >= 0)
        ? { oh: String(o.ysFix.oh), at: String(o.ysFix.at || '') } : null,
      at: o.at || nowISO(), updated: o.updated || o.at || nowISO()
    };
  }
  /* 미니앱은 명단을 백엔드가 사람(X-User)마다 따로 보관합니다.
     공용 localStorage 에 두면 함께 쓰는 사람에게 그대로 보입니다. */
  var SKEY = 'saju_session_roster_v1';
  var STORE = { mode: 'local', touched: false };   /* local | server | session */
  var CLOUD_SKIP = false;                          /* 서버에서 받아 합치는 중에는 되쏘지 않습니다 */
  function storeShape() {
    return { v: 1, list: SR.list.filter(function (x) { return !x.demo; }), at: nowISO(), secret_hide: SR.hideSecret ? '1' : '0' };
  }
  function storeApply(o) {
    if (!o || typeof o !== 'object') return false;
    if (Array.isArray(o.list)) SR.list = o.list.map(srNorm);
    if (o.secret_hide !== undefined && o.secret_hide !== null && o.secret_hide !== '')
      SR.hideSecret = (String(o.secret_hide) !== '0');
    SR.loaded = true; srFixSel();
    return true;
  }
  function sessionLoad() {
    if (IS_MINI) return false;          /* 미니앱은 세션 저장소에도 개인 자료를 두지 않습니다 */
    try { var raw = sessionStorage.getItem(SKEY); return raw ? storeApply(JSON.parse(raw)) : false; } catch (e) { return false; }
  }
  function sessionSave() {
    if (IS_MINI) return false;          /* 서버에 닿지 않으면 이 화면(메모리)에만 남깁니다 */
    try { sessionStorage.setItem(SKEY, JSON.stringify(storeShape())); return true; } catch (e) { return false; }
  }
  function srLoad() {
    if (IS_MINI) {
      if (!SR.loaded && !sessionLoad()) SR.loaded = true;
      srFixSel();
      return;
    }
    var raw = null;
    try { raw = localStorage.getItem(K.roster); } catch (e) { raw = null; }
    try {
      var o = JSON.parse(raw || 'null');
      if (o && Array.isArray(o.list)) SR.list = o.list.map(srNorm);
    } catch (e) { SR.list = []; }
    SR.loaded = true;
    srFixSel();
  }
  function srFixSel() {
    if (SR.sel && !srFind(SR.sel)) SR.sel = '';
    if (SR.cmp && (!srFind(SR.cmp) || SR.cmp === SR.sel)) SR.cmp = '';
    if (!SR.sel && SR.list.length) SR.sel = SR.list[0].id;
  }
  function srSave() {
    srFixSel();
    if (IS_MINI) {
      STORE.touched = true;
      if (STORE.mode !== 'server') { sessionSave(); return true; }
      fetch('api/roster', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        body: JSON.stringify(storeShape())
      }).then(function (r) { if (!r || !r.ok) throw new Error('http'); return r.json(); })
        .then(function (o) { if (!o || o.ok === false) throw new Error('bad'); })
        .catch(function () { sessionSave(); toast('저장이 서버에 닿지 않아 이 화면에서만 유지됩니다', true); });
      return true;
    }
    try { localStorage.setItem(K.roster, JSON.stringify({ v: 1, list: SR.list.filter(function (x) { return !x.demo; }), at: nowISO() })); }
    catch (e) { toast('사주 명단을 저장하지 못했습니다 — 저장 공간을 확인해 주십시오', true); return false; }
    if (!CLOUD_SKIP) { try { CLOUD.touch('roster'); } catch (e) { } }
    return true;
  }
  /* 첫 저장소 결정 — 서버가 답하면 서버 모드, 아니면 세션 모드 */
  function initStore(done) {
    if (!IS_MINI) { STORE.mode = 'local'; done(); return; }
    var fired = false;
    var fin = function () { if (fired) return; fired = true; done(); };
    var ctl = null, tm = null;
    try { if (AbortController) { ctl = new AbortController(); tm = setTimeout(function () { try { ctl.abort(); } catch (e) { } }, 5000); } } catch (e) { }
    setTimeout(fin, 6000);
    fetch('api/roster', { credentials: 'same-origin', cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r || !r.ok) throw new Error('http'); return r.json(); })
      .then(function (o) {
        if (tm) clearTimeout(tm);
        if (!o || o.ok === false) throw new Error('bad');
        STORE.mode = 'server';
        if (STORE.touched) srSave();
        else storeApply(o);
        if (fired) repaintBoth(); else fin();
      })
      .catch(function () { if (tm) clearTimeout(tm); STORE.mode = 'session'; if (!SR.loaded) srLoad(); fin(); });
  }
  /* ── 3b. 개인 자료·설정(대화·일기·보관함·언어·설정) ─────────────────
     피클 미니앱의 localStorage 는 함께 쓰는 모든 사람에게 똑같이 보입니다.
     그래서 미니앱에서는 개인 상태 키를 하나도 공용 localStorage 에 읽거나 쓰지 않고,
     사람(X-User)마다 따로 보관하는 이 앱의 백엔드(api/personal)로만 주고받습니다.
     → 새로 초대된 사람은 빈 명단·빈 대화·기본 설정에서 시작합니다.
     웹판(일반 브라우저)은 지금처럼 localStorage 를 그대로 씁니다. */
  var PERS = { arch: null, prefs: {}, pending: {}, timer: 0, touched: false, warned: 0 };
  /* 설정 하나 읽기·쓰기 — 웹판은 localStorage, 미니앱은 사람별 서버(api/personal) */
  function prefGet(k) {
    if (IS_MINI) return PERS.prefs[k];
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function prefSet(k, v) {
    if (IS_MINI) {
      PERS.prefs[k] = v;
      persQueue('prefs', Object.assign({}, PERS.prefs));
      return;
    }
    try { localStorage.setItem(k, v); } catch (e) { }
  }
  function applyPrefs() {
    var p = PERS.prefs || {};
    /* 48차 — 설정은 K.* 이름(saju_lang·saju_self_id…)으로 저장되는데 여기서는
       짧은 이름(lang·self…)으로 읽고 있어 미니앱에서 언어·대표 사주·비밀 숨김이
       다시 열 때 되살아나지 않았습니다. 두 이름을 모두 읽습니다. */
    var _pLang = p.lang || p[K.lang];
    if (_pLang && SR_LANGS.filter(function (x) { return x.v === _pLang; }).length) LANG = _pLang;
    try { document.documentElement.lang = (LANG === 'zh-CN' ? 'zh-Hans' : LANG === 'zh-TW' ? 'zh-Hant' : LANG); } catch (e) { }
    var _pSelf = p.self || p[K.self];
    if (_pSelf) SRS.self = String(_pSelf);
    if (p[K.past]) { try { var _past = JSON.parse(String(p[K.past])); if (Array.isArray(_past)) SRS.past = _past; } catch (e) { } }
    if (p.seen) SRS.seen = String(p.seen);
    var _pSec = (p.secret !== undefined && p.secret !== null) ? p.secret : p[K.secret];
    if (_pSec !== undefined && _pSec !== null) SR.hideSecret = (String(_pSec) !== '0');
    var _pTl = p.tl || p[K.tl];
    if (_pTl) SR.tlSort = (_pTl === 'desc') ? 'desc' : 'asc';
    if (SRS.self && !srFind(SRS.self)) SRS.self = '';
    /* 처음 들어온 사람 — 오늘 처음 연 것으로 기록해 둘 뿐입니다 */
    if (!SRS.seen) { SRS.seen = todayStr(); PERS.prefs.seen = SRS.seen; persQueue('prefs', Object.assign({}, PERS.prefs)); }
  }
  function persLoad(done) {
    if (!IS_MINI) { if (done) done(); return; }
    var fin = function () { if (done) done(); };
    fetch('api/personal', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (!r || !r.ok) throw new Error('http'); return r.json(); })
      .then(function (o) {
        if (!o || o.ok === false) throw new Error('bad');
        if (PERS.touched) return;          /* 이미 이 화면에서 새로 쓴 것이 있으면 서버 값으로 덮지 않습니다 */
        SRS.chat = (Array.isArray(o.chat) ? o.chat : []).slice(-24)
          .filter(function (m) { return m && typeof m === 'object'; });
        SRS.diary = (o.diary && Array.isArray(o.diary.list)) ? o.diary : { v: 1, list: [] };
        PERS.arch = Array.isArray(o.arch) ? o.arch : [];
        PERS.prefs = (o.prefs && typeof o.prefs === 'object') ? o.prefs : {};
        applyPrefs();
      })
      .catch(function () { })
      .then(fin, fin);
  }
  function persQueue(key, val) {
    if (!IS_MINI) return false;
    PERS.touched = true;
    PERS.pending[key] = val;
    clearTimeout(PERS.timer);
    PERS.timer = setTimeout(persFlush, 350);
    return true;
  }
  function persFlush() {
    var body = PERS.pending; PERS.pending = {};
    var keys = Object.keys(body);
    if (!keys.length) return;
    fetch('api/personal', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify(body)
    }).then(function (r) { if (!r || !r.ok) throw new Error('http'); return r.json(); })
      .then(function (o) { if (!o || o.ok === false) throw new Error('bad'); })
      .catch(function () {
        /* 서버에 닿지 않으면 이 화면(메모리)에만 남습니다 — 공용 저장소에는 절대 쓰지 않습니다 */
        if (!PERS.warned) { PERS.warned = 1; toast('대화·일기를 서버에 저장하지 못했습니다', true); }
      });
  }

  function srFind(id) { for (var i = 0; i < SR.list.length; i++) if (SR.list[i].id === id) return SR.list[i]; return null; }
  function srAdd(o) {
    var e = srNorm(o); e.at = nowISO(); e.updated = e.at;
    SR.list = SR.list.filter(function (x) { return !x.demo; });
    SR.list.push(e); SR.sel = e.id; SR.dw = null; SR.seun = null; SR.view = 'view';
    srSave(); return e;
  }
  function srUpdate(id, patch) {
    var e = srFind(id); if (!e) return null;
    var n = srNorm(Object.assign({}, e, patch, { id: e.id, at: e.at }));
    n.updated = nowISO();
    for (var k in n) e[k] = n[k];
    srSave(); return e;
  }
  function srDelete(id) {
    var i = -1, gone = null;
    for (var j = 0; j < SR.list.length; j++) if (SR.list[j].id === id) { i = j; gone = SR.list[j]; }
    if (i < 0) return;
    SR.list.splice(i, 1);
    if (SR.sel === id) SR.sel = SR.list.length ? (SR.list[Math.min(i, SR.list.length - 1)] || {}).id || '' : '';
    if (SR.cmp === id) SR.cmp = '';
    /* 대표 사주를 지우면 고정을 풀어 둡니다 — 없는 사람을 가리키지 않게 */
    if (SRS.self === id) { SRS.self = ''; prefSet(K.self, ''); }
    SR.dw = null; SR.seun = null;
    srSave();
    /* 서버에 올라간 사람이면 서버 줄도 지웁니다 */
    if (gone && gone.cid) { try { CLOUD.removedChart(gone.cid); } catch (e) { } }
  }

  /* ── 3c. 서울 서버 보관 — 서버에서 온 기록을 이 기기 기록과 합침 (2단계) ──
     기기에 있는 것을 지우지 않고 더합니다. 같은 사람은 cid(서버 줄) 나
     이름·생일·양음력이 같으면 한 사람으로 봅니다. */
  function srSamePerson(a, b) {
    if (!a || !b) return false;
    var an = String(a.name || '').trim(), bn = String(b.name || '').trim();
    if (!an || !bn) return false;
    return an === bn && String(a.date || '') === String(b.date || '') && String(a.cal || '양') === String(b.cal || '양');
  }
  function cloudSetCid(localId, cid) {
    if (!localId || !cid) return;
    var e = srFind(localId);
    if (!e) return;
    e.cid = String(cid);
    CLOUD_SKIP = true;
    try { localStorage.setItem(K.roster, JSON.stringify({ v: 1, list: SR.list.filter(function (x) { return !x.demo; }), at: nowISO() })); } catch (err) { }
    CLOUD_SKIP = false;
  }
  function cloudMerge(out) {
    var added = 0, addedDiary = 0;
    if (out && Array.isArray(out.roster)) {
      out.roster.forEach(function (r) {
        if (!r || typeof r !== 'object') return;
        var e = srNorm(r);
        if (!e.name && !e.cid) return;
        var hit = null, i, j;
        for (i = 0; i < SR.list.length && !hit; i++)
          if (e.cid && SR.list[i].cid && SR.list[i].cid === e.cid) hit = SR.list[i];
        for (j = 0; j < SR.list.length && !hit; j++)
          if (srSamePerson(SR.list[j], e)) hit = SR.list[j];
        if (hit) { if (e.cid) hit.cid = e.cid; return; }
        if (!e.name) return;
        SR.list.push(e); added++;
      });
    }
    if (out && out.diary && Array.isArray(out.diary.list)) {
      diaryLoad();
      var have = {};
      (SRS.diary.list || []).forEach(function (x) { if (x && x.id) have[x.id] = 1; });
      out.diary.list.forEach(function (x) {
        if (!x || !x.id || have[x.id]) return;
        SRS.diary.list.push(x); addedDiary++;
      });
      if (addedDiary) {
        SRS.diary.list.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
        CLOUD_SKIP = true; try { diarySaveStore(); } catch (e) { } CLOUD_SKIP = false;
      }
    }
    if (out && Array.isArray(out.chat) && (!SRS.chat || !SRS.chat.length) && out.chat.length) {
      SRS.chat = out.chat.slice(-24);
      CLOUD_SKIP = true; try { chatSave(); } catch (e) { } CLOUD_SKIP = false;
    }
    if (out && Array.isArray(out.arch) && out.arch.length) {
      var cur = archLoad().slice(), seen = {};
      cur.forEach(function (x) { if (x && x.q) seen[String(x.q) + '|' + String(x.at || '')] = 1; });
      out.arch.forEach(function (x) {
        if (!x || !x.q) return;
        var k = String(x.q) + '|' + String(x.at || '');
        if (seen[k]) return;
        seen[k] = 1; cur.push(x);
      });
      CLOUD_SKIP = true; try { archSave(cur); } catch (e) { } CLOUD_SKIP = false;
    }
    if (added || addedDiary) { srFixSel(); repaintBoth(); }
    return added;
  }
  /* cloud.js 에 내주는 이 앱의 기록 창 */
  var CLOUD_ADAPTER = {
    roster: function () { return SR.list.filter(function (x) { return x && !x.demo; }); },
    diary: function () { return diaryLoad(); },
    chat: function () { return chatLoad(); },
    arch: function () { return archLoad(); },
    merge: cloudMerge,
    setCid: cloudSetCid,
    lang: function () { return LANG; },
    toast: toast
  };

  /* ── 4. 서버 ─────────────────────────────────────────────────────── */
  function api(payload, opts) {
    opts = opts || {};
    /* 유입처 한 낱말 — 서버가 질문·계산을 어느 길로 들어온 사람으로 셀지 정합니다 */
    try { if (payload && payload.src == null) payload.src = SRC; } catch (e) { }
    var body = JSON.stringify(payload);
    var headers = { 'Content-Type': 'application/json' };
    if (API_KEY) { headers['apikey'] = API_KEY; headers['Authorization'] = 'Bearer ' + API_KEY; }
    var ctl = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer = null;
    var p = new Promise(function (resolve, reject) {
      if (ctl) timer = setTimeout(function () { try { ctl.abort(); } catch (e) { } }, opts.timeout || 25000);
      fetch(API_URL, { method: 'POST', headers: headers, body: body, signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.text().then(function (t) { return { status: r.status, text: t }; }); })
        .then(function (r) {
          var j = null;
          try { j = JSON.parse(r.text); } catch (e) { j = null; }
          if (!j || j.ok === false) {
            var msg = (j && j.error && j.error.message) || ('서버 응답 ' + r.status);
            var err = new Error(msg); err.code = (j && j.error && j.error.code) || 'bad'; throw err;
          }
          resolve(j);
        })
        .catch(function (e) { reject(e); })
        .then(function () { if (timer) clearTimeout(timer); });
    });
    return p;
  }
  function stateOut() {
    var o = {
      list: SR.list, sel: SR.sel, view: SR.view, edit: SR.edit, rel: SR.rel, q: SR.q,
      sort: SR.sort, dw: SR.dw, seun: SR.seun, month: SR.month, cmp: SR.cmp,
      deep: !!SR.deep, hideSecret: !!SR.hideSecret, tlSort: SR.tlSort, tlEdit: SR.tlEdit,
      tlDraft: SR.tlDraft, placeManual: !!SR.placeManual, form: SR.form, qa: SR.qa, gn: SR.gn
    };
    /* 메모는 기기에만 둡니다 — 서버로 보내지 않고 화면을 끼운 뒤 채웁니다 */
    o.list = SR.list.map(function (x) {
      var c = {}; for (var k in x) c[k] = x[k]; c.memo = ''; return c;
    });
    if (o.form) { o.form = Object.assign({}, o.form); o.form.memo = ''; }
    return o;
  }
  function homeOut() {
    return {
      self: SRS.self, picking: !!SRS.picking, sheet: !!SRS.sheet, newbook: !!SRS.newbook,
      prevId: SRS.prevId, rel: SRS.rel, relOut: SRS.relOut, yfilter: SRS.yfilter,
      draft: SRS.draft, chat: SRS.chat, past: pastLoad(), diary: SRS.diary, seen: SRS.seen
    };
  }

  /* ── 5. 화면 그리기 ──────────────────────────────────────────────── */
  function spinner(txt) {
    return '<div class="srv-load" role="status" aria-live="polite">' +
      '<span class="srv-spin" aria-hidden="true"></span><b>' + esc(txt || '불러오는 중…') + '</b></div>';
  }
  function failBox(err, retry) {
    var m = (typeof navigator !== 'undefined' && navigator.onLine === false)
      ? '인터넷이 끊긴 것 같습니다. 연결을 확인하고 다시 시도해 주십시오.'
      : '서버에 이어지지 않았습니다. 잠시 뒤 다시 시도해 주십시오.';
    return '<div class="srv-fail" role="alert"><b>화면을 불러오지 못했습니다</b>' +
      '<p>' + esc(m) + (err && err.message ? '<br><span class="k">(' + esc(String(err.message).slice(0, 120)) + ')</span>' : '') + '</p>' +
      '<button type="button" class="btn primary" data-retry="' + esc(retry || 'panel') + '">↻ 다시 시도</button></div>';
  }
  function paintPanel() {
    var host = document.getElementById('panel-saju');
    if (!host) { return; }
    if (BUSY.panel) { BUSY.panelQueue = true; return; }
    BUSY.panel = true;
    var first = !LAST.panel;
    if (first) host.innerHTML = spinner('사주 화면을 불러오는 중…');
    api({ mode: 'panel', lang: LANG, state: stateOut(), home: homeOut() })
      .then(function (r) {
        LAST.panel = r.html;
        host.innerHTML = r.html;
        afterPanel();
      })
      .catch(function (e) { host.innerHTML = failBox(e, 'panel'); })
      .then(function () { BUSY.panel = false; if (BUSY.panelQueue) { BUSY.panelQueue = false; paintPanel(); } });
  }
  function paintDetail() {
    var host = document.getElementById('sr-main');
    if (!host) { paintPanel(); return; }
    if (SR.view === 'form') { paintForm(); return; }
    if (BUSY.detail) { BUSY.detailQueue = true; return; }
    BUSY.detail = true;
    api({ mode: 'detail', lang: LANG, state: stateOut(), home: homeOut() })
      .then(function (r) { host.innerHTML = r.html; afterPanel(); })
      .catch(function (e) { host.innerHTML = failBox(e, 'detail'); })
      .then(function () { BUSY.detail = false; if (BUSY.detailQueue) { BUSY.detailQueue = false; paintDetail(); } });
  }
  function paintForm() {
    var host = document.getElementById('sr-main');
    if (!host) { paintPanel(); return; }
    api({ mode: 'form', lang: LANG, state: stateOut(), home: homeOut() })
      .then(function (r) { host.innerHTML = r.html; afterPanel(); })
      .catch(function (e) { host.innerHTML = failBox(e, 'form'); });
  }
  function paintHome() {
    var host = document.getElementById('srs-home');
    if (!host) { return; }
    if (BUSY.home) { BUSY.homeQueue = true; return; }
    BUSY.home = true;
    var first = !LAST.home;
    if (first) host.innerHTML = spinner('오늘의 화면을 불러오는 중…');
    api({ mode: 'home', lang: LANG, state: stateOut(), home: homeOut() })
      .then(function (r) { LAST.home = r.html; host.innerHTML = r.html; afterHome(); })
      .catch(function (e) { if (first) host.innerHTML = failBox(e, 'home'); })
      .then(function () { BUSY.home = false; if (BUSY.homeQueue) { BUSY.homeQueue = false; paintHome(); } });
  }
  function afterPanel() {
    fillMemo();
    try { srLangSelSync(); } catch (e) { }
    try { stripSoon(); } catch (e) { }
    try { i18nSoon(); } catch (e) { }
    try { qaWait(); } catch (e) { }
    /* 검증 보기·3축 표 — 서랍을 그린 뒤 그 자리로 내려 줍니다 */
    if (EMPH_GO) { var go = EMPH_GO; EMPH_GO = ''; flash(go); }
  }
  /* 문답 — 질문은 이미 내려왔는데 답이 아직 없을 때 '답을 찾고 있습니다…' 를 그 자리에 */
  function qaWait() {
    var boxes = document.querySelectorAll('.sr-qa-a');
    var want = SR.qaSeen || '';
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i].querySelector('.sr-qa-body');
      if (!b) continue;
      var txt = String(b.textContent || '').trim();
      if (!txt && !b.querySelector('.srv-spin')) {
        b.innerHTML = '<div class="srv-load" role="status" aria-live="polite"><span class="srv-spin" aria-hidden="true"></span><b>답을 찾고 있습니다…</b></div>';
      } else if (txt && want) {
        var q = boxes[i].querySelector('.sr-qa-q');
        var qa = (want === 'gn') ? (SR.gn || {}) : ((SR.qa || {})[want] || {});
        if (q && qa.a && String(q.textContent || '').trim() === String(qa.q || '').trim()) {
          SR.qaSeen = '';
          var det = boxes[i].closest ? boxes[i].closest('details') : null;
          if (det) det.open = true;      /* 접힌 상자 안이면 펼쳐서 보이게 */
          try { boxes[i].scrollIntoView({ block: 'nearest' }); } catch (e) { }
        }
      }
    }
    /* 기운 채우기 문답 — 답이 있으면 그 상자를 펼쳐 둡니다 */
    if (SR.gn && SR.gn.q) {
      var d = document.getElementById('sr-gnwrap');
      if (d) d.open = true;
    }
  }
  function afterHome() {
    try { srLangSelSync(); } catch (e) { }
    try { if (!IS_MINI && window.SAJU_CLOUD) window.SAJU_CLOUD.refreshLabels(); } catch (e) { }
    try { stripSoon(); } catch (e) { }
    try { i18nSoon(); } catch (e) { }
    try { headSync(); } catch (e) { }
    try { threadAfterPaint(); } catch (e) { }
    try { heroInstall(); } catch (e) { }
  }
  /* 웹판 — 도사 카드 끝(흐름 안)에 설치 단추를 놓습니다.
     떠 있던 단추가 대화카드를 가리던 문제를 없애고도 눈에 띄게 두는 자리입니다. */
  function heroInstall() {
    if (IS_MINI) return;
    try {
      if (isStandalone()) return;
      var diff = document.querySelector('#srs-home .dosa-diff');
      if (!diff || !diff.parentNode) return;
      if (document.getElementById('pwa-hero')) return;
      var b = document.createElement('button');
      b.type = 'button'; b.id = 'pwa-hero'; b.className = 'pwa-install pwa-hero';
      b.textContent = pwaTxt().btn;
      b.addEventListener('click', installTap);
      diff.parentNode.insertBefore(b, diff);
    } catch (e) { }
  }
  function fillMemo() {
    var ta = document.getElementById('sr-memo-ta');
    if (!ta || !SR.sel) return;
    var e = srFind(SR.sel);
    if (e && String(ta.value || '') !== String(e.memo || '')) ta.value = e.memo || '';
  }
  function headSync() {
    try {
      var hd = document.querySelector('#srs-home .srs-top');
      if (!hd) return;
      var h = Math.round(hd.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty('--srs-head', h + 'px');
    } catch (e) { }
  }
  /* 서버 응답 두 개(패널·홈)가 같은 상태를 보도록 묶어 그립니다 */
  function repaintBoth() { paintHome(); paintPanel(); }

  /* ── 6. 손짓(이벤트) ─────────────────────────────────────────────── */
  function onPick(act, el) {
    if (act === 'sel') {
      SR.sel = el.getAttribute('data-id') || ''; SR.cmp = ''; SR.dw = null; SR.seun = null; SR.month = null;
      SR.view = 'view'; SR.qa = {}; SR.gn = null;
      paintPanel(); return true;
    }
    if (act === 'rel') { SR.rel = el.getAttribute('data-v') || ''; SR.view = 'view'; paintPanel(); return true; }
    if (act === 'dw') {
      var n = parseInt(el.getAttribute('data-n'), 10);
      SR.dw = (SR.dw === n) ? null : n; SR.seun = null; SR.month = null; paintDetail(); return true;
    }
    if (act === 'seun') {
      var y = parseInt(el.getAttribute('data-y'), 10);
      SR.seun = (SR.seun === y) ? null : y; SR.month = null; paintDetail(); return true;
    }
    if (act === 'month') {
      var mo = parseInt(el.getAttribute('data-m'), 10);
      SR.month = (SR.month === mo) ? null : mo; paintDetail(); return true;
    }
    if (act === 'cmpgo') {
      var s = document.getElementById('sr-cmp-sel');
      SR.cmp = s ? s.value : ''; paintDetail();
      if (SR.cmp) toast('두 사람을 비교합니다');
      return true;
    }
    if (act === 'tlsort') {
      SR.tlSort = (SR.tlSort === 'desc') ? 'asc' : 'desc';
      prefSet(K.tl, SR.tlSort); paintDetail(); return true;
    }
    return false;
  }
  /* ── 6b. 첫 화면 카드의 '확인·수정' · '검증 보기' (2026-12-08) ────────
     첫 화면·상세 화면의 HTML 은 서울 서버가 그립니다. 그 안의 data-emph 단추는
     예전 껍데기(44차 이전 saju.js)가 손짓을 붙여 주었는데, 화면을 서버가 그리게
     바꾸면서 그 손짓이 이 파일에서 빠졌습니다 — 눌러도 아무 일이 없던 까닭입니다.
       ① 확인·수정(birth) — 그 사람의 생년월일·출생지 고치기 폼을 서랍에 엽니다
       ② 검증 보기(yong)   — 사건 타임라인 검증으로 직행합니다. 명단 서랍을 열고
                              '자세히 보기'를 펼친 뒤 생애 타임라인(#sr-past)에
                              사건을 넣는 자리로 내려 줍니다. 바로 아래 #sr-retro
                              (용신 역점검 — 실삶 정합도)로 이어집니다
       ③ 3축 표(basis) — 판정 근거(#sr-basis) · 역점검(retro) — #sr-retro */
  function emphOpen(kind) {
    var id = String(SRS.self || SR.sel || '');
    var me = id ? srFind(id) : null;
    if (!me && SR.list && SR.list.length) { id = SR.list[0].id; me = srFind(id); }
    if (!me) { sheetOpen(true); return; }
    if (kind === 'birth') {
      SR.form = Object.assign({}, me); SR.edit = id; SR.view = 'form';
      SR.placeManual = false; SR.dw = null; SR.seun = null; SR.month = null;
      sheetOpen(true);
      return;
    }
    SR.sel = id; SR.edit = ''; SR.form = null; SR.view = 'view';
    SR.qa = {}; SR.gn = null; SR.dw = null; SR.seun = null; SR.month = null;
    SR.deep = true;                        /* '자세히 보기'(sr-deep)를 펼친 채로 그립니다 */
    /* 검증 보기(yong)는 사건 타임라인 검증 자리로 — 2026-12-08 원장님 지시.
       사건을 넣는 표(#sr-past)가 먼저 나오고, 그 바로 아래 #sr-retro 에서
       실삶 정합도가 채워집니다. */
    EMPH_GO = (kind === 'retro') ? 'sr-retro'
      : (kind === 'yong' ? 'sr-past' : 'sr-basis');
    sheetOpen(true);
  }
  /* ── 6c. 그림 크게 보기 — data-srview (2026-12-08 복원) ────────────
     서버가 그리는 화면 안의 '🔍 크게 보기' 단추(물상 그림·용신 배경화면·희신·
     이번 대운·이번 달·벽면 배경화면)는 data-vsrc·data-vtitle·data-vnote·
     data-vname 을 달고 있습니다. 44차 껍데기 개편 때 이 손짓이 사라져
     눌러도 아무 일이 없었습니다. 여기서 위임 한 곳으로 되살립니다 —
     화면을 다시 그려도(document 위임) 늘 살아 있습니다. */
  var VIEWER = null, VIEWER_BACK = null;
  function viewerClose() {
    if (!VIEWER) return;
    try { VIEWER.parentNode && VIEWER.parentNode.removeChild(VIEWER); } catch (e) { }
    VIEWER = null;
    try { document.body.classList.remove('sr-view-on'); } catch (e) { }
    var b = VIEWER_BACK; VIEWER_BACK = null;
    if (b && b.focus) { try { b.focus({ preventScroll: true }); } catch (e) { } }
  }
  function viewerOpen(el) {
    var src = String(el.getAttribute('data-vsrc') || '');
    if (!src) return;
    var title = String(el.getAttribute('data-vtitle') || el.getAttribute('aria-label') || '');
    var note = String(el.getAttribute('data-vnote') || '');
    var name = String(el.getAttribute('data-vname') || '');
    if (!VIEWER) {
      VIEWER_BACK = el;
      VIEWER = document.createElement('div');
      VIEWER.className = 'sr-view'; VIEWER.id = 'sr-view';
      VIEWER.setAttribute('role', 'dialog'); VIEWER.setAttribute('aria-modal', 'true');
      VIEWER.setAttribute('aria-label', '그림 크게 보기'); VIEWER.tabIndex = -1;
      document.body.appendChild(VIEWER);
      try { document.body.classList.add('sr-view-on'); } catch (e) { }
      VIEWER.addEventListener('click', function (ev) {
        if (ev.target === VIEWER) { viewerClose(); return; }
        var c = ev.target.closest ? ev.target.closest('[data-vclose]') : null;
        if (c) viewerClose();
      });
    }
    var down = name ? '<a class="sr-vbtn primary" href="' + esc(src) + '" download="' + esc(name) + '">저장</a>' : '';
    VIEWER.innerHTML = '<div class="sr-view-in">' +
      '<img class="sr-view-img" src="' + esc(src) + '" alt="' + esc(title) + '">' +
      '<div class="sr-view-tx"><b>' + esc(title) + '</b>' +
      '<span' + (note ? '' : ' hidden') + '>' + esc(note) + '</span></div>' +
      '<div class="sr-view-bt">' + down +
      '<button type="button" class="sr-vbtn" data-vclose="1">닫기</button></div></div>' +
      '<button type="button" class="sr-view-x" data-vclose="1" aria-label="닫기">✕</button>';
    var im = VIEWER.querySelector('.sr-view-img');
    if (im) im.addEventListener('error', function () {
      var tx = VIEWER && VIEWER.querySelector('.sr-view-tx span');
      if (tx) { tx.hidden = false; tx.textContent = (tx.textContent ? tx.textContent + ' ' : '') + '그림을 불러오지 못했습니다.'; }
    });
    try { VIEWER.focus({ preventScroll: true }); } catch (e) { }
  }
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && VIEWER) { viewerClose(); }
  });

  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;

    var vw = t.closest('[data-srview]');
    if (vw) { ev.preventDefault(); viewerOpen(vw); return; }
    var vc = t.closest('[data-vclose]');
    if (vc) { ev.preventDefault(); viewerClose(); return; }

    var retry = t.closest('[data-retry]');
    if (retry) {
      var which = retry.getAttribute('data-retry');
      if (which === 'home') paintHome(); else if (which === 'detail') paintDetail(); else paintPanel();
      return;
    }
    if (t.closest('[data-exp-close]')) { closeExpMenu(); return; }
    var ce = t.closest('[data-city]');
    if (ce) { pickCity(ce.getAttribute('data-city'), ce.getAttribute('data-lon'), ce.getAttribute('data-tz')); return; }

    var ee = t.closest('[data-emph]');
    if (ee) { emphOpen(ee.getAttribute('data-emph')); return; }

    var de = t.closest('[data-dosa]');
    if (de) { onDosa(de.getAttribute('data-dosa'), de, ev); return; }

    var ie = t.closest('[data-iu]');
    if (ie) { if (onIu(ie.getAttribute('data-iu'), ie, ev)) return; }

    var se = t.closest('[data-srs]');
    if (se) { if (onSrs(se.getAttribute('data-srs'), se, ev)) { ev.preventDefault(); return; } }

    var el = t.closest('[data-sr]');
    if (el) {
      var act = el.getAttribute('data-sr');
      var id = el.getAttribute('data-id') || '';
      if (onPick(act, el)) return;
      onSr(act, el, id);
    }
  }
  function onSr(act, el, id) {
    if (act === 'new') { SR.form = { rel: '지인', cal: '양' }; SR.edit = ''; SR.view = 'form'; SR.placeManual = false; paintPanel(); return; }
    if (act === 'edit') { var e0 = srFind(id); if (!e0) return; SR.form = Object.assign({}, e0); SR.edit = id; SR.view = 'form'; paintPanel(); return; }
    if (act === 'cancel') { SR.view = 'view'; SR.edit = ''; SR.form = null; paintPanel(); return; }
    if (act === 'save') { saveForm(); return; }
    if (act === 'del') {
      var e1 = srFind(id); if (!e1) return;
      askConfirm('「' + (e1.name || '이름 없음') + '」을(를) 사주 명단에서 지웁니다. 되돌릴 수 없습니다. 계속할까요?', '지우기').then(function (ok) {
        if (!ok) return;
        srDelete(id); SR.view = 'view'; repaintBoth(); toast('명단에서 지웠습니다');
      });
      return;
    }
    if (act === 'hour') {
      var hh = parseInt(el.getAttribute('data-h'), 10);
      var e2 = srFind(SR.sel); if (!e2) return;
      askConfirm(pad2(hh) + '시 시진으로 확정하고 저장할까요? (생시를 ' + pad2(hh) + '시로 바꿉니다)', '확정').then(function (ok) {
        if (!ok) return;
        srUpdate(e2.id, { hour: hh }); SR.dw = null; SR.seun = null; repaintBoth(); toast(pad2(hh) + '시로 확정했습니다');
      });
      return;
    }
    if (act === 'memosave') {
      var ta = document.getElementById('sr-memo-ta');
      srUpdate(id || SR.sel, { memo: ta ? ta.value : '' });
      var msg = document.getElementById('sr-msg'); if (msg) msg.textContent = '저장했습니다';
      toast('메모를 저장했습니다'); return;
    }
    if (act === 'expmenu') { openExpMenu(); return; }
    if (act === 'copy') { doCopy(); return; }
    if (act === 'exp') { srExport(); return; }
    if (act === 'imp') { var fi = document.getElementById('sr-file'); if (fi) fi.click(); return; }
    if (act === 'demo') { openDemo(); return; }
    if (act === 'democlose') { closeDemo(); return; }
    if (act === 'qaask') { askQa(el.getAttribute('data-layer') || 'easy', el.getAttribute('data-v') || ''); return; }
    if (act === 'qafree') { var qi = document.getElementById('sr-qa-' + (el.getAttribute('data-layer') || 'easy') + '-in'); askQa(el.getAttribute('data-layer') || 'easy', qi ? qi.value : ''); return; }
    if (act === 'gnask') { askGn(el.getAttribute('data-v') || ''); return; }
    if (act === 'gnfree') { var gi = document.getElementById('sr-gn-in'); askGn(gi ? gi.value : ''); return; }
    if (act === 'yspick') { SR.dw = null; SR.seun = null; SR.month = null; srUpdate(SR.sel, { ysFix: { oh: el.getAttribute('data-v'), at: nowISO() } }); repaintBoth(); toast(el.getAttribute('data-v') + ' 을(를) 용신으로 놓고 다시 그렸습니다'); return; }
    if (act === 'ysret') { SR.dw = null; SR.seun = null; SR.month = null; srUpdate(SR.sel, { ysFix: null }); repaintBoth(); toast('고정 산식 용신으로 되돌렸습니다'); return; }
    if (act === 'retrogo') { paintDetail(); flash('sr-retro'); return; }
    if (act === 'easygo') { flash('sr-easy'); return; }
    if (act === 'tladd') { tlAdd(); return; }
    if (act === 'tledit') { SR.tlEdit = id; paintDetail(); return; }
    if (act === 'tlcancel') { SR.tlEdit = ''; paintDetail(); return; }
    if (act === 'tlsave') { tlSave(id); return; }
    if (act === 'tldel') { tlDel(id); return; }
    if (act === 'tlout') { tlOut(id, el.getAttribute('data-v') || ''); return; }
    if (act === 'schoolfill') { tlSchool('fill'); return; }
    if (act === 'schoolclear') { tlSchool('clear'); return; }
  }

  /* ── 7. 홈(사주도사) 손짓 ────────────────────────────────────────── */
  function onSrs(act, el, ev) {
    if (act === 'sheet') { SRS.newbook = false; SRS.prevId = ''; sheetOpen(true); if (ev) ev.preventDefault(); return true; }
    if (act === 'selfpick-open') { SRS.picking = !SRS.picking; paintHome(); return true; }
    if (act === 'selfpick') {
      var id = el.getAttribute('data-id');
      if (id) {
        SRS.picking = false; SRS.self = id; prefSet(K.self, id); repaintBoth();
        var nm = (srFind(id) || {}).name || '이 사람';
        toast('「' + nm + '」 님을 대표 사주로 고정했습니다 — 앱을 열 때마다 첫 화면에 뜹니다');
      }
      return true;
    }
    if (act === 'selfclear') {
      SRS.self = ''; SRS.picking = false; prefSet(K.self, ''); repaintBoth();
      toast('대표 사주를 해제했습니다 — 본인·첫 사람으로 돌아갑니다');
      return true;
    }
    if (act === 'newchat') { newChat(); return true; }
    if (act === 'newself') { SRS.picking = false; sheetOpen(true); pickNew(); return true; }
    if (act === 'jump') {
      var to = el.getAttribute('data-to') || '';
      var sec = to ? document.getElementById(to) : null;
      try { if (sec && sec.tagName === 'DETAILS') sec.open = true; } catch (e) { }
      if (sec && sec.scrollIntoView) { try { sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { } }
      return true;
    }
    if (act === 'ask') { askDosa(el.getAttribute('data-q') || ''); return true; }
    if (act === 'send') { var inp = document.getElementById('srs-ask-in'); askDosa(inp ? inp.value : ''); return true; }
    if (act === 'review') { SRS.draft = Object.assign({ date: todayStr(), title: '', text: '', mood: '', open: true, edit: '' }, SRS.draft || {}); paintHome(); flash('srs-diary'); return true; }
    if (act === 'dopen') {
      var d = SRS.draft || {};
      d.open = !d.open; if (d.open && !d.date) d.date = todayStr(); if (!d.open) d.edit = '';
      SRS.draft = d; paintHome(); flash('srs-diary'); return true;
    }
    if (act === 'dcancel') { SRS.draft = { date: todayStr(), title: '', text: '', mood: '', open: false, edit: '' }; paintHome(); return true; }
    if (act === 'dmood') {
      SRS.draft = SRS.draft || {};
      var v = el.getAttribute('data-v') || '';
      SRS.draft.mood = (SRS.draft.mood === v) ? '' : v;
      syncDraft(); paintHome(); flash('srs-diary'); return true;
    }
    if (act === 'dsave') { syncDraft(); diarySave(); return true; }
    if (act === 'dedit') { diaryEdit(el.getAttribute('data-id')); return true; }
    if (act === 'ddel') { diaryDel(el.getAttribute('data-id')); return true; }
    if (act === 'dyear') { SRS.yfilter = el.getAttribute('data-v') || ''; paintHome(); flash('srs-diary'); return true; }
    if (act === 'rel') { SRS.rel = el.getAttribute('data-id') || ''; paintHome(); flash('srs-rel'); return true; }
    if (act === 'relnew') { sheetOpen(true); pickNew(); return true; }
    if (act === 'event') { askDosa(el.getAttribute('data-ev') || 'contract', el.getAttribute('data-ev') || 'contract'); return true; }
    return false;
  }
  function onIu(act, el, ev) {
    if (act === 'alllist') { openAllList(); return true; }
    if (act === 'allclose') { closeAllList(); return true; }
    if (act === 'showsecret') { SR.hideSecret = false; prefSet(K.secret, '0'); closeAllList(); repaintBoth(); return true; }
    if (act === 'allsecret') { SR.hideSecret = !SR.hideSecret; prefSet(K.secret, SR.hideSecret ? '1' : '0'); openAllList(); return true; }
    if (act === 'allsort') { SR.sort = el.getAttribute('data-v') || 'recent'; openAllList(); return true; }
    if (act === 'allrel') { SR.rel = el.getAttribute('data-v') || ''; openAllList(); return true; }
    if (act === 'allpick') { var id = el.getAttribute('data-id'); if (id) { SR.sel = id; SR.view = 'view'; closeAllList(); repaintBoth(); } return true; }
    if (act === 'allstar') {
      var sid = el.getAttribute('data-id');
      if (sid) {
        var snm = (srFind(sid) || {}).name || '이 사람';
        if (SRS.self === sid) { SRS.self = ''; prefSet(K.self, ''); toast('대표 사주를 해제했습니다'); }
        else { SRS.self = sid; prefSet(K.self, sid); toast('「' + snm + '」 님을 대표 사주로 고정했습니다'); }
        openAllList(); paintHome();
      }
      return true;
    }
    if (act === 'alldel') {
      var id2 = el.getAttribute('data-id'); var e3 = srFind(id2);
      if (e3) askConfirm('「' + (e3.name || '이름 없음') + '」을(를) 지웁니다. 되돌릴 수 없습니다.', '지우기').then(function (ok) {
        if (ok) { srDelete(id2); openAllList(); paintPanel(); }
      });
      return true;
    }
    if (act === 'deep') { SR.deep = true; var d = document.getElementById('sr-deep'); if (d) d.open = true; flash('sr-deep'); return true; }
    if (act === 'go') {
      var to = el.getAttribute('data-to') || '';
      var sec = to ? document.getElementById(to) : null;
      if (sec && sec.scrollIntoView) { try { sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { } }
      return true;
    }
    if (act === 'card') { doPngCard(); return true; }
    return false;
  }

  /* ── 8. 사람 넣기·고치기 ─────────────────────────────────────────── */
  function gv(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
  function gc(id) { var el = document.getElementById(id); return !!(el && el.checked); }
  /* 생년월일 — 연·월·일 세 칸을 한 줄(YYYY-MM-DD)로 */
  function formDate() {
    var y = gv('sr-f-y').replace(/[^0-9]/g, '').slice(0, 4);
    var mo = gv('sr-f-m'), d = gv('sr-f-d');
    var hid = document.getElementById('sr-f-date');
    var v = (y.length === 4 && mo && d) ? (y + '-' + pad2(mo) + '-' + pad2(d)) : '';
    if (hid && hid.value !== v) hid.value = v;
    return v;
  }
  /* 도시 — 서버가 준 목록에서 골라 경도·타임존을 채웁니다 */
  var PLACES = null;
  function loadPlaces() {
    if (PLACES) return Promise.resolve(PLACES);
    return api({ mode: 'meta', lang: LANG }).then(function (r) { PLACES = r.places || []; return PLACES; });
  }
  function citySearch() {
    var q = gv('sr-f-placeq');
    var box = document.getElementById('sr-city-list');
    if (!box) return;
    if (!q) { box.innerHTML = ''; box.classList.remove('on'); return; }
    loadPlaces().then(function (list) {
      var ql = q.toLowerCase();
      var hit = list.filter(function (x) { return x.name && (x.name.toLowerCase().indexOf(ql) >= 0); }).slice(0, 8);
      box.innerHTML = hit.length ? hit.map(function (x) {
        return '<button type="button" class="sr-city-it" data-city="' + esc(x.name) + '" data-lon="' + esc(x.lon) + '" data-tz="' + esc(x.tz) + '">' +
          '<b>' + esc(x.name) + '</b><i>' + esc(String(x.lon)) + '° · ' + esc(x.tz) + '</i></button>';
      }).join('') : '<div class="sr-city-none">그 이름의 도시를 찾지 못했습니다 — 경도와 타임존을 직접 넣으셔도 됩니다.</div>';
      box.classList.add('on');
    }).catch(function () { });
  }
  function pickCity(name, lon, tz) {
    var p = document.getElementById('sr-f-place'); if (p) p.value = name;
    var q = document.getElementById('sr-f-placeq'); if (q) q.value = name;
    var l = document.getElementById('sr-f-lon'); if (l) l.value = String(lon);
    var t = document.getElementById('sr-f-tz'); if (t) t.value = tz || 'Asia/Seoul';
    var box = document.getElementById('sr-city-list'); if (box) { box.innerHTML = ''; box.classList.remove('on'); }
    SR.placeManual = true;
  }
  function readForm() {
    var d = formDate();
    return srNorm({
      id: SR.edit || undefined,
      name: gv('sr-f-name'), rel: gv('sr-f-rel'), relCustom: gv('sr-f-relc'), sex: gv('sr-f-sex'),
      cal: gv('sr-f-cal'), date: d, leap: gv('sr-f-leap'), hour: gv('sr-f-hour'), min: gv('sr-f-min'),
      bplace: gv('sr-f-place'), blon: gv('sr-f-lon'), btz: gv('sr-f-tz'), sajuManual: gv('sr-f-saju'),
      secret: gc('sr-f-secret'), memo: gv('sr-f-memo')
    });
  }
  function saveForm() {
    var v = readForm();
    if (!v.name) { toast('이름을 넣어 주십시오'); return; }
    if (!v.date && !v.sajuManual) { toast('생년월일을 넣어 주십시오'); return; }
    var go = function () {
      var isNew = !SR.edit;
      if (SR.edit) srUpdate(SR.edit, v); else srAdd(v);
      SR.view = 'view'; SR.edit = ''; SR.form = null;
      saveWait();            /* 누르는 즉시 '저장 중…' 으로 바꿉니다 (같은 단추를 두 번 누르지 않게) */
      repaintBoth(); toast('사주 명단에 저장했습니다');
      /* 사주 계산 한 건 — 숫자만 알립니다(개인정보 없음). 실패해도 화면은 그대로입니다. */
      if (isNew && window.SAJU_STATS) { try { window.SAJU_STATS.event('chart_calc'); } catch (e) { } }
    };
    if (v.cal === '음' && v.date) {
      saveWait('음력 날짜를 양력으로 바꾸는 중…');
      api({ mode: 'meta', lang: LANG, lunar: { date: v.date, leap: v.leap } })
        .then(function (r) { if (!r.lunar) { toast('음력 ' + v.date + ' — 그 달에 윤달이 없거나 환산 범위를 벗어났습니다', true); paintPanel(); return; } go(); })
        .catch(function () { go(); });
      return;
    }
    go();
  }
  /* 저장 단추를 누른 즉시 — 화면을 '저장 중' 으로 바꿔 반응이 바로 보이게 */
  function saveWait(msg) {
    var host = document.getElementById('panel-saju');
    if (!host) return;
    var e = srFind(SR.sel) || {};
    host.innerHTML = '<div class="srv-load" role="status" aria-live="polite"><span class="srv-spin" aria-hidden="true"></span><b>' +
      esc(msg || ((e.name || '사주') + ' — 저장하고 사주를 그리는 중…')) + '</b></div>';
  }

  /* ── 9. 생애 타임라인 ────────────────────────────────────────────── */
  function tlYearInput() { return gv('sr-tl-y'); }
  function tlAdd() {
    var e = srFind(SR.sel); if (!e) { toast('먼저 사람을 고르십시오', true); return; }
    var t = gv('sr-tl-t');
    if (!t) { toast('사건 내용을 함께 적어 주십시오', true); return; }
    api({ mode: 'tl', lang: LANG, op: 'add', y: tlYearInput(), a: gv('sr-tl-a'), m: gv('sr-tl-m'), k: gv('sr-tl-k'), t: t, entry: e })
      .then(function (r) {
        if (!r.item) { toast('연도(1980) · 나이(8살) · 학교(초3·중2·고3)로 넣어 주십시오', true); return; }
        var L = (e.tl || []).slice(); L.push(r.item);
        srUpdate(e.id, { tl: L, events: r.events || e.events });
        SR.tlDraft = { y: String(r.item.y), k: r.item.k };
        SR.tlEdit = ''; paintDetail();
        toast(r.item.y + '년 · ' + String(r.item.t || '').slice(0, 20) + ' — 넣었습니다');
      })
      .catch(function (err) { toast(err.message || '넣지 못했습니다', true); });
  }
  function tlSave(id) {
    var e = srFind(SR.sel); if (!e) return;
    var it = null;
    (e.tl || []).forEach(function (x) { if (x.id === id) it = x; });
    if (!it) return;
    api({ mode: 'tl', lang: LANG, op: 'edit', y: gv('sr-tle-y'), a: gv('sr-tle-a'), m: gv('sr-tle-m'), k: gv('sr-tle-k'), t: gv('sr-tle-t'), entry: e })
      .then(function (r) {
        if (!r.item) { toast('연도나 나이를 넣어 주십시오', true); return; }
        it.y = r.item.y; it.m = r.item.m; it.k = r.item.k; it.t = r.item.t;
        srUpdate(e.id, { tl: e.tl, events: r.events || e.events });
        SR.tlEdit = ''; paintDetail(); toast('고쳤습니다');
      })
      .catch(function (err) { toast(err.message || '고치지 못했습니다', true); });
  }
  function tlDel(id) {
    var e = srFind(SR.sel); if (!e) return;
    var L = (e.tl || []).filter(function (x) { return x.id !== id; });
    srUpdate(e.id, { tl: L }); paintDetail(); toast('지웠습니다');
  }
  function tlOut(id, v) {
    var e = srFind(SR.sel); if (!e) return;
    (e.tl || []).forEach(function (x) { if (x.id === id) x.out = (x.out === v) ? '' : v; });
    srUpdate(e.id, { tl: e.tl }); paintDetail();
  }
  function tlSchool(mode) {
    var e = srFind(SR.sel); if (!e) return;
    api({ mode: 'tl', lang: LANG, op: 'school', mode: mode, entry: e })
      .then(function (r) { if (Array.isArray(r.tl)) { srUpdate(e.id, { tl: r.tl }); paintDetail(); } })
      .catch(function (err) { toast(err.message || '학제 눈금을 만들지 못했습니다', true); });
  }

  /* ── 10. 문답 ────────────────────────────────────────────────────── */
  function askQa(layer, q) {
    var v = String(q || '').trim();
    if (!v) { toast('궁금한 것을 적어 주십시오', true); return; }
    SR.qa = SR.qa || {};
    SR.qa[layer] = { q: v, a: '' };
    SR.qaSeen = layer;
    paintDetail();
    api({ mode: 'qa', lang: LANG, layer: layer, q: v, state: stateOut(), home: homeOut() })
      .then(function (r) {
        if (SR.qa[layer] && SR.qa[layer].q === v) { SR.qa[layer].a = r.html || ''; paintDetail(); }
      })
      .catch(function (err) { toast(err.message || '답을 받지 못했습니다', true); });
  }
  function askGn(q) {
    var v = String(q || '').trim();
    if (!v) { toast('궁금한 것을 적어 주십시오', true); return; }
    SR.gn = { q: v, a: '' };
    SR.qaSeen = 'gn';
    var d = document.getElementById('sr-gnwrap'); if (d) d.open = true;
    paintDetail();
    api({ mode: 'gn', lang: LANG, q: v, state: stateOut(), home: homeOut() })
      .then(function (r) {
        if (SR.gn && SR.gn.q === v) { SR.gn.a = r.html || ''; paintDetail(); }
      })
      .catch(function (err) { toast(err.message || '답을 받지 못했습니다', true); });
  }

  /* ── 11. 일기 ────────────────────────────────────────────────────── */
  function diaryLoad() {
    if (SRS.diary) return SRS.diary;
    SRS.diary = { v: 1, list: [] };
    if (IS_MINI) return SRS.diary;     /* 미니앱은 공용 localStorage 를 읽지 않습니다 (api/personal 이 채웁니다) */
    var o = null;
    try { o = JSON.parse(store(K.diary) || 'null'); } catch (e) { o = null; }
    if (o && Array.isArray(o.list)) SRS.diary = o;
    return SRS.diary;
  }
  function diarySaveStore() {
    var d = SRS.diary || { v: 1, list: [] };
    if (IS_MINI) { persQueue('diary', d); return; }
    store(K.diary, JSON.stringify(d));
    if (!CLOUD_SKIP) { try { CLOUD.touch('personal'); } catch (e) { } }
  }
  function syncDraft() {
    var d = SRS.draft || {};
    d.date = (gv('srs-d-date') || todayStr()).slice(0, 10);
    d.title = gv('srs-d-title');
    d.text = (document.getElementById('srs-d-text') || {}).value || '';
    SRS.draft = d;
  }
  function diarySave() {
    diaryLoad();
    var d = SRS.draft || {};
    if (!String(d.text || '').trim()) { toast('오늘의 기록을 적어 주십시오', true); return; }
    var L = SRS.diary.list;
    if (d.edit) {
      for (var i = 0; i < L.length; i++) if (L[i].id === d.edit) {
        L[i] = Object.assign({}, L[i], { date: d.date, title: d.title, text: d.text, mood: d.mood || '' });
      }
    } else {
      L.push({ id: uid(), date: d.date || todayStr(), title: d.title || '', text: d.text, mood: d.mood || '', at: nowISO() });
    }
    SRS.draft = { date: todayStr(), title: '', text: '', mood: '', open: false, edit: '' };
    diarySaveStore(); paintHome(); flash('srs-diary'); toast('오늘의 일기에 담았습니다');
  }
  function diaryEdit(id) {
    diaryLoad();
    var it = null;
    (SRS.diary.list || []).forEach(function (x) { if (x.id === id) it = x; });
    if (!it) return;
    SRS.draft = { date: it.date, title: it.title, text: it.text, mood: it.mood || '', open: true, edit: id };
    paintHome(); flash('srs-diary');
  }
  function diaryDel(id) {
    diaryLoad();
    askConfirm('이 기록을 지웁니다. 되돌릴 수 없습니다.', '지우기').then(function (ok) {
      if (!ok) return;
      SRS.diary.list = (SRS.diary.list || []).filter(function (x) { return x.id !== id; });
      diarySaveStore(); paintHome(); flash('srs-diary');
    });
  }

  /* ── 12. 사주도사 대화 ───────────────────────────────────────────── */
  function chatLoad() {
    if (SRS.chat) return SRS.chat;
    SRS.chat = [];
    if (IS_MINI) return SRS.chat;      /* 미니앱은 공용 localStorage 를 읽지 않습니다 (api/personal 이 채웁니다) */
    var o = null;
    try { o = JSON.parse(store(K.chat) || 'null'); } catch (e) { o = null; }
    SRS.chat = (Array.isArray(o) ? o : []).slice(-24).filter(function (m) { return m && typeof m === 'object'; });
    return SRS.chat;
  }
  function chatSave() {
    if (IS_MINI) { persQueue('chat', (SRS.chat || []).slice(-24)); return; }
    try { store(K.chat, JSON.stringify((SRS.chat || []).slice(-24))); } catch (e) { }
    if (!CLOUD_SKIP) { try { CLOUD.touch('personal'); } catch (e) { } }
  }
  /* ── 48차 — 지난 대화 ─────────────────────────────────────────────────
     「새 대화」를 누르면 지금까지의 문답을 여기에 옮겨 두고 현재 창만 비웁니다.
     대화 기록은 하나도 잃지 않고, 대화 맥락만 새로 시작됩니다.
       웹판 = 이 브라우저(localStorage), 미니앱 = 사람별 서버(prefs)
       대화 본문은 HTML 대신 글자만 추려 담습니다(요청 크기·용량 보호, 8개 언어 공통). */
  function pastLoad() {
    if (SRS.past) return SRS.past;
    if (IS_MINI) return (SRS.past = []);
    var a = null;
    try { a = JSON.parse(store(K.past) || 'null'); } catch (e) { a = null; }
    return (SRS.past = (Array.isArray(a) ? a : []).filter(function (x) { return x && typeof x === 'object'; }));
  }
  function pastSave(list) {
    var out = (list || []).filter(function (x) { return x && typeof x === 'object'; }).slice(0, 8);
    /* 요청 본문·저장 공간을 넘지 않게 — 오래된 묶음부터 덜어 냅니다 */
    while (out.length > 1 && JSON.stringify(out).length > 40000) out.pop();
    SRS.past = out;
    if (IS_MINI) { prefSet(K.past, JSON.stringify(out)); return; }
    try { store(K.past, JSON.stringify(out)); } catch (e) { }
  }
  /* 답의 HTML 을 글자로 — 문단·줄바꿈을 살려 담습니다(지난 대화 보기용) */
  function pastText(html) {
    var d = document.createElement('div');
    d.innerHTML = String(html || '')
      .replace(/<\s*br\s*\/?\s*>/gi, '\n')
      .replace(/<\s*\/\s*p\s*>/gi, '\n')
      .replace(/<\s*\/\s*li\s*>/gi, '\n')
      .replace(/<\s*\/\s*div\s*>/gi, '\n');
    return String(d.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  /* 지금 대화를 「지난 대화」에 옮기고 현재 창을 비웁니다 (성공하면 true) */
  function archiveChat() {
    chatLoad();
    var cur = (SRS.chat || []).slice(-30);
    if (!cur.length) return false;
    var msgs = cur.map(function (m) {
      return {
        q: String((m && m.q) || '').slice(0, 200),
        t: String((m && m.t) || '').slice(0, 200),
        x: String(pastText(m && m.h) || '').slice(0, 2400)
      };
    });
    var past = pastLoad().slice();
    past.unshift({ id: 'c' + Date.now().toString(36), at: nowISO(), msgs: msgs });
    pastSave(past);
    SRS.chat = [];
    chatSave();
    SRS.expanded = false; SRS.reveal = false; SRS.busy = false;
    return true;
  }
  /* 「새 대화」 단추 — 지난 대화에 남기고 새 창을 엽니다 */
  function newChat() {
    if (!archiveChat()) { toast(tx('nempty')); return; }
    paintHome();
    setTimeout(function () {
      var d = document.getElementById('srs-dosa');
      if (d && d.scrollIntoView) { try { d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { } }
    }, 350);
    toast(tx('nchat'));
  }
  /* 보관함 — 미니앱은 사람별 서버 보관, 웹판은 이 브라우저 보관 */
  function archLoad() {
    if (PERS.arch) return PERS.arch;
    if (IS_MINI) return (PERS.arch = []);
    var a = [];
    try { a = JSON.parse(store(K.arch) || '[]'); } catch (e) { a = []; }
    return (PERS.arch = Array.isArray(a) ? a : []);
  }
  function archSave(list) {
    PERS.arch = list;
    if (IS_MINI) { persQueue('arch', list.slice(0, 60)); return; }
    try { store(K.arch, JSON.stringify(list.slice(0, 60))); } catch (e) { }
    if (!CLOUD_SKIP) { try { CLOUD.touch('personal'); } catch (e) { } }
  }
  function askDosa(q, ev) {
    var v = String(q || '').trim();
    if (!v) { toast('궁금한 것을 적어 주십시오', true); return; }
    chatLoad();
    var msg = { q: v, t: '', h: '', k: '' };
    SRS.chat.push(msg);
    SRS.busy = true;
    chatSave();
    /* 서버 왕복을 기다리지 않고, 질문 말풍선과 '답을 찾고 있습니다…' 를 바로 띄웁니다 */
    var tAsk = Date.now();
    threadPending(v);
    var inp = document.getElementById('srs-ask-in'); if (inp) inp.value = '';
    var showAnswer = function () {
      SRS.busy = false; chatSave();
      SRS.reveal = true;
      /* 답이 너무 빨리 와도 '답을 찾고 있습니다…' 를 눈으로 볼 수 있게 최소 시간을 둡니다 */
      var wait = Math.max(0, 450 - (Date.now() - tAsk));
      setTimeout(paintHome, wait);
    };
    api({ mode: 'dosa', lang: LANG, q: v, ev: ev || '', state: stateOut(), home: homeOut() })
      .then(function (r) {
        msg.t = r.t || ''; msg.h = r.h || ''; msg.k = r.k || '';
        showAnswer();
      })
      .catch(function (err) {
        msg.h = '<p>' + esc(err.message || '답을 받지 못했습니다') + '</p>';
        showAnswer();
      });
  }
  /* 질문을 보내는 즉시 — 스레드에 질문 + '답을 찾고 있습니다…' */
  function threadPending(q) {
    var th = document.getElementById('srs-thread');
    if (!th) return null;
    var old = document.getElementById('srs-pending');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var me = document.createElement('div'); me.className = 'srs-th me'; me.textContent = q;
    var bot = document.createElement('div'); bot.className = 'srs-th bot dosa-bot'; bot.id = 'srs-pending';
    bot.innerHTML = '<span class="srs-th-t">답을 찾고 있습니다…</span>' +
      '<span class="dosa-dots" aria-hidden="true"><i></i><i></i><i></i></span>';
    th.appendChild(me); th.appendChild(bot);
    th.classList.add('dosa-all'); SRS.expanded = true;
    threadReveal(bot);
    return bot;
  }
  /* 스레드의 마지막 말풍선이 화면에 보이도록 — 스레드 안에서도, 페이지에서도 */
  function threadReveal(el) {
    try {
      var th = document.getElementById('srs-thread');
      if (th) th.scrollTop = th.scrollHeight;
      /* smooth 는 늦게 따라오므로 '바로 보이게' 즉시 내립니다 */
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    } catch (e) { }
  }
  /* 서버가 그린 홈으로 바뀐 뒤 — 방금 받은 답이 보이게 펼치고 내립니다 */
  function threadAfterPaint() {
    if (!SRS.reveal) return;
    SRS.reveal = false;
    var th = document.getElementById('srs-thread');
    if (!th) return;
    if (SRS.expanded) th.classList.add('dosa-all');
    var bots = th.querySelectorAll('.srs-th.bot');
    threadReveal(bots.length ? bots[bots.length - 1] : th);
  }

  /* ── 13. 서랍·전체 명단 ──────────────────────────────────────────── */
  function sheetOpen(open) {
    var col = document.querySelector('.col-in');
    if (!col) return;
    SRS.sheet = !!open;
    if (open) {
      col.classList.add('srs-open');
      document.body.classList.add('srs-drawer');
      if (!document.body.classList.contains('srs-chart')) { try { document.documentElement.style.overflow = 'hidden'; } catch (e) { } }
      paintPanel();
      try { col.scrollTop = 0; } catch (e) { }
    } else {
      col.classList.remove('srs-open');
      document.body.classList.remove('srs-drawer');
      document.body.classList.remove('srs-chart');
      try { document.documentElement.style.overflow = ''; } catch (e) { }
      paintHome();
    }
  }
  function pickNew() {
    SRS.newbook = true; SRS.prevId = SRS.self || '';
    SR.form = { rel: '지인', cal: '양' }; SR.edit = ''; SR.view = 'form';
    paintPanel(); flash('panel-saju');
  }
  function openAllList() {
    /* 48차 — 서버의 '전체 명단' 창(alllist)을 받아 옵니다.
       44차에 화면을 서버가 그리게 바뀌면서 'list'(옆 명단)를 받아 창이 깨졌던 것을 바로잡았습니다. */
    api({ mode: 'alllist', lang: LANG, state: stateOut(), home: homeOut() })
      .then(function (r) { showSheet(r.html); })
      .catch(function (e) { toast(e.message || '명단을 불러오지 못했습니다', true); });
  }
  function closeAllList() {
    var w = document.getElementById('iu-allwrap'); if (w && w.parentNode) w.parentNode.removeChild(w);
    try { document.body.classList.remove('iu-all-on'); } catch (e) { }
  }
  function showSheet(html) {
    closeAllList();
    var tmp = document.createElement('div');
    tmp.innerHTML = String(html || '');
    var first = tmp.firstElementChild;
    var w;
    if (first && first.classList && first.classList.contains('iu-allwrap')) { w = first; tmp.removeChild(first); }
    else { w = document.createElement('div'); w.className = 'iu-allwrap'; w.innerHTML = String(html || ''); }
    w.id = 'iu-allwrap';
    document.body.appendChild(w);
    try { document.body.classList.add('iu-all-on'); } catch (e) { }
    if (typeof srI18nApply === 'function') { try { srI18nApply(w); } catch (e) { } }
    try { stripSoon(); } catch (e) { }
  }

  /* 사주도사 답 아래 단추 — 보관함 · 일기 · 복사 · 펼치기 */
  function plainOf(html) {
    var d = document.createElement('div');
    d.innerHTML = String(html || '');
    return String(d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function onDosa(act, el, ev) {
    var i = parseInt(el.getAttribute('data-i'), 10) || 0;
    var list = chatLoad();
    var m = list[i] || null;
    if (act === 'expand') {
      var th = document.getElementById('srs-thread');
      if (th) {
        var on = !th.classList.contains('dosa-all');
        th.classList.toggle('dosa-all', on);
        SRS.expanded = on;
        var bs = document.querySelectorAll('[data-dosa="expand"]');
        for (var bi = 0; bi < bs.length; bi++) bs[bi].textContent = on ? '대화 접기 ⌃' : '대화 펼치기 ⌄';
        if (on) threadReveal(th);
      }
      ev.preventDefault();
      return;
    }
    if (act === 'arch') {
      if (!m) return;
      var arch = archLoad().slice();
      arch.unshift({ q: m.q || '', t: m.t || '', h: m.h || '', k: m.k || '', at: nowISO() });
      archSave(arch);
      toast('보관함에 담았습니다'); ev.preventDefault(); return;
    }
    if (act === 'copy') {
      if (!m) return;
      copyText(plainOf(m.h), '복사했습니다'); ev.preventDefault(); return;
    }
    if (act === 'diary') {
      if (!m) return;
      SRS.draft = { date: todayStr(), title: (m.t || '오늘의 기록').slice(0, 40), text: plainOf(m.h).slice(0, 2000), mood: '', open: true, edit: '' };
      paintHome(); flash('srs-diary'); toast('오늘의 일기에 담았습니다'); ev.preventDefault(); return;
    }
    if (act === 'pcopy' || act === 'pdel') {
      var pi = parseInt(el.getAttribute('data-i'), 10) || 0;
      var pt = pastLoad()[pi];
      if (act === 'pcopy') {
        if (!pt) return;
        var txt = (pt.msgs || []).map(function (x) {
          return String(x.q || '') + '\n' + (x.t ? String(x.t) + '\n' : '') + String(x.x || '');
        }).join('\n\n—\n\n');
        copyText(txt, tx('pcopy')); ev.preventDefault(); return;
      }
      if (!pt) return;
      var when = String(pt.at || '').slice(0, 10);
      askConfirm(tx('pdel', { when: when, n: (pt.msgs || []).length }), tx('del')).then(function (ok) {
        if (!ok) return;
        var l2 = pastLoad().slice(); l2.splice(pi, 1); pastSave(l2); paintHome(); toast(tx('pdelok'));
      });
      ev.preventDefault(); return;
    }
    ev.preventDefault();
  }

  /* ── 14. 내보내기 ────────────────────────────────────────────────── */
  function openExpMenu() {
    closeExpMenu();
    var e = srFind(SR.sel);
    var w = document.createElement('div');
    w.className = 'sr-expwrap'; w.id = 'sr-expwrap';
    w.innerHTML =
      '<div class="sr-expmenu" role="dialog" aria-label="인쇄·내보내기">' +
      '<div class="sr-expmenu-hd"><b>인쇄 · 내보내기</b><button type="button" class="sr-exp-x" data-exp-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="sr-expwho">' + esc(e ? (e.name || '이름 없음') : '사람을 먼저 고르십시오') + '</div>' +
      '<button type="button" class="sr-ex" data-ex="print"><i>🖨</i><b>인쇄 / PDF 저장</b><em>종이·PDF로 깔끔하게</em></button>' +
      '<button type="button" class="sr-ex" data-ex="png"><i>🖼</i><b>이미지(PNG) 저장</b><em>한 장 요약 카드 — 카톡 전송용</em></button>' +
      '<button type="button" class="sr-ex" data-ex="html"><i>📄</i><b>HTML 파일로 저장</b><em>그림·표까지 그대로 담긴 파일</em></button>' +
      '<button type="button" class="sr-ex" data-ex="txt"><i>📝</i><b>텍스트(.txt)로 저장</b><em>메모장에 붙일 수 있게</em></button>' +
      '<button type="button" class="sr-ex" data-ex="md"><i>📑</i><b>마크다운(.md)으로 저장</b><em>노션·옵시디언에 붙이기</em></button>' +
      '<button type="button" class="sr-ex" data-ex="copy"><i>📋</i><b>전체 내용 복사</b><em>카톡·메모에 붙여넣기</em></button>' +
      '<button type="button" class="sr-ex" data-ex="share"><i>📤</i><b>공유하기</b><em>아이폰 공유 시트로 보내기</em></button>' +
      '</div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (ev) {
      if (ev.target === w) { closeExpMenu(); return; }
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-ex]') : null;
      if (!b) return;
      var act = b.getAttribute('data-ex');
      closeExpMenu();
      if (act === 'print') doPrint();
      else if (act === 'png') doPngCard();
      else if (act === 'html') doHTML();
      else if (act === 'txt') doTextFile(false);
      else if (act === 'md') doTextFile(true);
      else if (act === 'copy') doCopy();
      else if (act === 'share') doShare();
    });
  }
  function closeExpMenu() { var w = document.getElementById('sr-expwrap'); if (w && w.parentNode) w.parentNode.removeChild(w); }
  function doPrint() {
    var d = document.getElementById('sr-deep');
    var was = d ? d.hasAttribute('open') : false;
    if (d) d.setAttribute('open', '');
    window.addEventListener('afterprint', function back() {
      if (d && !was) d.removeAttribute('open');
      window.removeEventListener('afterprint', back);
    });
    setTimeout(function () { window.print(); }, 60);
  }
  function doHTML() {
    var el = document.getElementById('sr-main') || document.getElementById('panel-saju');
    if (!el) return;
    var css = '';
    try {
      var st = document.querySelectorAll('style');
      for (var i = 0; i < st.length; i++) css += st[i].textContent;
    } catch (e) { }
    var e = srFind(SR.sel);
    var html = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>' +
      esc((e && e.name) || '사주') + ' — 사주 간명</title><style>' + css + '</style></head><body>' + el.innerHTML + '</body></html>';
    downloadFile(((e && e.name) || '사주') + '-사주간명.html', new Blob([html], { type: 'text/html;charset=utf-8' }));
    toast('HTML 파일로 저장했습니다');
  }
  function reportText(md) {
    return api({ mode: 'report', lang: LANG, md: !!md, state: stateOut(), home: homeOut() })
      .then(function (r) { return r.html || ''; });
  }
  function doTextFile(md) {
    reportText(md).then(function (txt) {
      var e = srFind(SR.sel);
      downloadFile(((e && e.name) || '사주') + (md ? '-사주간명.md' : '-사주간명.txt'),
        new Blob([txt], { type: 'text/plain;charset=utf-8' }));
      toast(md ? '마크다운으로 저장했습니다' : '텍스트로 저장했습니다');
    }).catch(function (err) { toast(err.message || '내보내지 못했습니다', true); });
  }
  function doCopy() {
    reportText(false).then(function (txt) {
      copyText(txt, '사주 간명을 복사했습니다');
    }).catch(function (err) { toast(err.message || '복사하지 못했습니다', true); });
  }
  function doShare() {
    reportText(false).then(function (txt) {
      var e = srFind(SR.sel);
      if (navigator.share) { navigator.share({ title: ((e && e.name) || '사주') + ' — 사주 간명', text: txt }).catch(function () { }); }
      else copyText(txt, '공유를 지원하지 않는 환경이라 복사했습니다');
    }).catch(function (err) { toast(err.message || '공유하지 못했습니다', true); });
  }
  function copyText(txt, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { toast(okMsg || '복사했습니다'); }, function () { fallbackCopy(txt, okMsg); });
        return;
      }
    } catch (e) { }
    fallbackCopy(txt, okMsg);
  }
  function fallbackCopy(txt, okMsg) {
    var ok = false;
    try {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      ok = document.execCommand('copy'); ta.remove();
    } catch (e) { ok = false; }
    if (ok) { toast(okMsg || '복사했습니다'); return; }
    showCopySheet(txt);
  }
  /* 복사가 막힌 화면(피클 앱·일부 브라우저) — 글을 그대로 띄워 골라 복사하게 */
  function showCopySheet(txt) {
    var w = document.createElement('div');
    w.className = 'pwa-wrap'; w.id = 'copy-wrap';
    w.innerHTML = '<div class="pwa-sheet copy-sheet" role="dialog">' +
      '<div class="pwa-sheet-hd"><b>복사할 글</b><button type="button" class="pwa-x" data-copy-close="1" aria-label="close">✕</button></div>' +
      '<p class="pwa-fine">아래 글을 길게 눌러 전체를 고른 뒤 복사해 주십시오.</p>' +
      '<textarea class="copy-ta" readonly rows="12">' + esc(txt) + '</textarea>' +
      '<div class="ask-bt"><button type="button" class="btn primary" data-copy-all="1">전체 선택</button></div></div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (ev) {
      if (ev.target === w || (ev.target.closest && ev.target.closest('[data-copy-close]'))) { w.parentNode.removeChild(w); return; }
      if (ev.target.closest && ev.target.closest('[data-copy-all]')) {
        var ta = w.querySelector('.copy-ta');
        if (ta) { ta.focus(); ta.select(); }
      }
    });
  }
  function downloadFile(name, blob) {
    try {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) { } }, 1200);
    } catch (e) { toast('저장하지 못했습니다', true); }
  }
  function doPngCard() {
    var e = srFind(SR.sel);
    if (!e) { toast('사람을 먼저 고르십시오', true); return; }
    api({ mode: 'card', lang: LANG, state: stateOut(), home: homeOut() })
      .then(function (r) {
        var blob = svgToPng(r.svg, r.w || 1240, r.h || 1660);
        blob.then(function (b) { downloadFile(((e.name || '사주')) + '-사주카드.png', b); toast('이미지(PNG)로 저장했습니다'); })
          .catch(function () { toast('그림을 만들지 못했습니다', true); });
      })
      .catch(function (err) { toast(err.message || '그림을 만들지 못했습니다', true); });
  }
  function svgToPng(svg, w, h) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        try {
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          cv.toBlob(function (b) { b ? resolve(b) : reject(new Error('blob')); }, 'image/png');
        } catch (e) { reject(e); }
      };
      img.onerror = function () { reject(new Error('img')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  function srExport() {
    var data = { kind: 'saju-roster', v: 1, at: nowISO(), list: SR.list.filter(function (x) { return !x.demo; }) };
    downloadFile('사주명리-명단-' + todayStr().replace(/-/g, '') + '.json',
      new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    toast('사주 명단 ' + data.list.length + '명을 JSON으로 내보냈습니다');
  }
  function importFile(f) {
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var o = JSON.parse(String(fr.result || 'null'));
        var lst = o && Array.isArray(o.list) ? o.list : (Array.isArray(o) ? o : null);
        if (!lst) { toast('이 파일은 사주 명단이 아닙니다', true); return; }
        var cur = SR.list.filter(function (x) { return !x.demo; });
        var byId = {};
        cur.forEach(function (x) { byId[x.id] = x; });
        lst.forEach(function (x) {
          var n = srNorm(x);
          if (byId[n.id]) { var u = srNorm(Object.assign({}, byId[n.id], n)); byId[n.id] = u; }
          else byId[n.id] = n;
        });
        SR.list = Object.keys(byId).map(function (k) { return byId[k]; });
        srSave(); repaintBoth(); toast(lst.length + '명을 가져왔습니다');
      } catch (e) { toast('가져오지 못했습니다 — JSON 파일인지 확인해 주십시오', true); }
    };
    fr.readAsText(f);
  }

  /* ── 15. 예시 사주 ───────────────────────────────────────────────── */
  var DEMO = {
    id: 'demo', demo: 1, name: '예시', rel: '지인', sex: '남', cal: '양',
    date: '1990-05-15', hour: '10', min: '30', bplace: '서울'
  };
  function openDemo() {
    srLoad();
    var has = null;
    for (var i = 0; i < SR.list.length; i++) if (SR.list[i].id === 'demo') has = SR.list[i];
    if (!has) { SR.list.unshift(srNorm(DEMO)); has = SR.list[0]; }
    SR.form = null; SR.edit = ''; SR.view = 'view';
    SR.sel = 'demo'; SR.cmp = ''; SR.dw = null; SR.seun = null; SR.month = null; SR.rel = ''; SR.q = '';
    paintPanel();
  }
  function closeDemo() {
    SR.list = SR.list.filter(function (e) { return !e.demo; });
    if (SR.sel === 'demo') SR.sel = SR.list.length ? SR.list[0].id : '';
    SR.view = 'view'; SR.edit = ''; SR.cmp = '';
    SR.dw = null; SR.seun = null; SR.month = null;
    paintPanel();
  }

  /* ── 16. 언어 ────────────────────────────────────────────────────── */
  function srLangSelSync() {
    ['saju-lang', 'saju-lang-home'].forEach(function (sid) {
      var sel = document.getElementById(sid);
      if (!sel) return;
      if (sel.value !== LANG) { try { sel.value = LANG; } catch (e) { } }
      if (sel.value !== LANG) {
        var opts = sel.options || [];
        for (var i = 0; i < opts.length; i++) if (opts[i].value === LANG) opts[i].selected = true;
      }
    });
  }
  function setLang(code) {
    code = (SR_LANGS.filter(function (x) { return x.v === code; }).length) ? code : 'ko';
    /* 48차 — 언어를 바꾸면 그때까지의 대화는 「지난 대화」에 남기고 창을 비웁니다.
       (다른 언어 화면에 이전 언어의 질문·답이 그대로 남지 않게) */
    var prevLang = LANG;
    var kept = false;
    if (prevLang !== code && (SRS.chat || []).length) { kept = archiveChat(); }
    LANG = code;
    prefSet(K.lang, code);
    try { document.documentElement.lang = (code === 'zh-CN' ? 'zh-Hans' : code === 'zh-TW' ? 'zh-Hant' : code); } catch (e) { }
    TR = {};
    LAST.panel = ''; LAST.home = '';
    try { showInstall(!isStandalone()); } catch (e) { }
    repaintBoth();
    try { if (window.SAJU_CLOUD) window.SAJU_CLOUD.refreshLabels(); } catch (e) { }
    var msg = { ko: '한국어로 봅니다', en: 'English mode', ja: '日本語で表示します', 'zh-CN': '已切换为简体中文', 'zh-TW': '已切換為繁體中文', vi: 'Đã chuyển sang tiếng Việt', es: 'Ahora en español', fr: 'Affichage en français' }[code] || '';
    if (msg) toast(kept ? (msg + ' · ' + tx('lkeep')) : msg);
  }

  /* ── 17. 다국어 — 사전은 서버에 있습니다 ─────────────────────────── */
  /* 번역이 필요한 문장만 모아 서버에 묻습니다. 사전 전체를 브라우저로
     내려받지 않습니다. */
  var I18N_SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1, SELECT: 1, OPTION: 1, INPUT: 1 };
  var I18N_INLINE = { B: 1, I: 1, EM: 1, STRONG: 1, S: 1, SMALL: 1, SPAN: 1, A: 1, BR: 1, U: 1, SUP: 1, SUB: 1, KBD: 1, CITE: 1, TIME: 1, SVG: 1, IMG: 1, MARK: 1, ABBR: 1 };
  var TOKEN = '\u0001';
  var PHRASES = ['Green · Teal · Fresh leaf', 'Red · Orange · Plum', 'Yellow · Beige · Ochre', 'White · Silver · Grey', 'Black · Navy · Deep blue',
    '\\(In · Myo hours\\)', '\\(Sa · O hours\\)', '\\(Sin · Yu hours\\)', '\\(Hae · Ja · Chuk hours\\)'];
  var ELRX = new RegExp('(?:' + PHRASES.join('|') + ')' +
    '|(?:Wood|Fire|Earth|Metal|Water)\\s*\\([木火土金水]\\)' +
    '|\\b(?:Wood|Fire|Earth|Metal|Water)\\b|\\d+(?:[.,]\\d+)?', 'g');

  function isPacked() { return LANG !== 'ko' && LANG !== 'en'; }
  /* ── 49차 — 서양권·베트남어 화면의 명리 용어 한자 병기 제거 ──────────────
     지시(2026-12-10): "서양권 (用神) 한자 제거" — ko·ja·zh-CN·zh-TW 에서만
     한자를 남기고 en·es·fr·vi 화면에서는 걷어 냅니다.
       · 괄호째 붙은 한자 — " (用神)" " （用神）" 삭제
       · 글자 하나만 남은 자리(첫 화면 네 낱말 카드의 <em>用神</em>) — 비움
       · 문장 속에 홀로 남은 한자 — 영어 이름으로 ("Called 用神." → "Called the core element.")
     오행 한자(Earth (土))와 간지(丙午 Byeong-O)는 명식 표기라 그대로 둡니다. */
  var HAN_KEEP = { ko: 1, ja: 1, 'zh-CN': 1, 'zh-TW': 1 };
  var TERM_HAN = '用神|喜神|忌神|大運|歲運|格局|調候|十星|五行|空亡|合沖|四柱';
  var TERM_EN = {
    '用神': 'the core element', '喜神': 'the supportive element', '忌神': 'the excess element',
    '大運': 'the 10-year rhythm', '歲運': 'the annual rhythm', '格局': 'the structure',
    '調候': 'seasonal balance', '十星': 'the ten roles', '五行': 'the five elements',
    '空亡': 'empty branches', '合沖': 'combinations and clashes', '四柱': 'the four pillars'
  };
  var TERM_RE_PAREN = new RegExp('\\s*[（(]\\s*(?:' + TERM_HAN + ')\\s*[)）]', 'g');
  var TERM_RE_BARE = new RegExp('(?:' + TERM_HAN + ')', 'g');
  var TERM_RE_WHOLE = new RegExp('^(?:' + TERM_HAN + ')$');
  function keepHan() { return !!HAN_KEEP[LANG]; }
  function stripTermHan(root) {
    if (!root || keepHan()) return;
    var walk = function (el) {
      var kids = el.childNodes || [];
      for (var i = 0; i < kids.length; i++) {
        var n = kids[i];
        if (n.nodeType === 3) {
          var raw = n.nodeValue || '';
          if (!raw || !/[用喜忌大歲格調十五空合四]/.test(raw)) continue;
          var t = raw.replace(TERM_RE_PAREN, '');
          var whole = t.replace(/^\s+|\s+$/g, '');
          if (whole && TERM_RE_WHOLE.test(whole)) {
            /* 낱말 하나만 남은 자리(네 낱말 카드의 <em>用神</em>)는 글자째 걷어 냅니다 */
            try { if (n.parentNode) { n.parentNode.removeChild(n); i--; continue; } } catch (e) { }
            n.nodeValue = '';
            continue;
          }
          t = t.replace(TERM_RE_BARE, function (m) { return TERM_EN[m] || ''; });
          if (t !== raw) n.nodeValue = t;
        } else if (n.nodeType === 1) {
          var nm = n.nodeName;
          if (nm === 'SCRIPT' || nm === 'STYLE' || nm === 'TEXTAREA' || nm === 'OPTION' || nm === 'SELECT') continue;
          walk(n);
        }
      }
    };
    try { walk(root); } catch (e) { }
  }
  /* 사전을 거치지 않는 화면(영어판)은 그린 직후에 바로 걷어 냅니다 */
  function stripSoon() {
    if (isPacked() || LANG === 'ko') return;
    try { stripTermHan(document.body); } catch (e) { }
  }
  function normTxt(s) { return String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(); }
  function trLookup(s) {
    if (Object.prototype.hasOwnProperty.call(TR, s)) return TR[s];
    var n = normTxt(s);
    if (n !== s && Object.prototype.hasOwnProperty.call(TR, n)) return TR[n];
    if (n) {
      var lo = n.charAt(0).toLowerCase() + n.slice(1);
      if (Object.prototype.hasOwnProperty.call(TR, lo)) return TR[lo];
      var up = n.charAt(0).toUpperCase() + n.slice(1);
      if (Object.prototype.hasOwnProperty.call(TR, up)) return TR[up];
    }
    return null;
  }
  function maskText(t, elems) {
    var out = String(t).replace(ELRX, function (m) { elems.push(m); return TOKEN + (elems.length - 1) + TOKEN; });
    out = out.replace(/(hot or cold — )(running hot|a little warm|even|on the cool side|cold)/g, function (m, pre, v) { elems.push(v); return pre + TOKEN + (elems.length - 1) + TOKEN; });
    out = out.replace(/(Dampness reads as )(water pools easily|some dampness|even|dries easily|very dry)/g, function (m, pre, v) { elems.push(v); return pre + TOKEN + (elems.length - 1) + TOKEN; });
    return out;
  }
  function makeKey(el) {
    var slots = [], elems = [], key = '', pieces = [], ok = true;
    var kids = el.childNodes || [];
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType === 3) {
        var t = n.nodeValue || '';
        if (t.trim()) { key += maskText(t, elems); pieces.push(n); } else key += t;
      } else if (n.nodeType === 1) {
        var nm = n.nodeName;
        if (nm === 'SELECT' || nm === 'OPTION' || nm === 'INPUT' || nm === 'BUTTON' || nm === 'TEXTAREA') { ok = false; continue; }
        if (I18N_SKIP[nm]) continue;
        key += '{' + slots.length + '}';
        slots.push(n);
      }
    }
    return { key: key, slots: slots, elems: elems, pieces: pieces, ok: ok };
  }
  function rebuildable(el) {
    var kids = el.childNodes;
    for (var i = 0; i < kids.length; i++) { var n = kids[i]; if (n.nodeType === 1 && !I18N_INLINE[n.nodeName]) return false; }
    return true;
  }
  function collect(root, keys, texts) {
    var kids = (root && root.childNodes) || [];
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType === 3) {
        var v = String(n.nodeValue || '');
        if (v.trim() && normTxt(v).length > 1) texts[normTxt(v)] = 1;
        continue;
      }
      if (n.nodeType !== 1) continue;
      if (I18N_SKIP[n.nodeName]) continue;
      var mk = makeKey(n);
      if (mk.key && mk.key.trim()) keys[mk.key] = 1;
      collect(n, keys, texts);
    }
  }
  var TR_PENDING = 0, TR_TIMER = null;
  function i18nSoon() {
    if (!isPacked()) return;
    clearTimeout(TR_TIMER);
    TR_TIMER = setTimeout(function () { i18nApply(); }, 30);
  }
  function i18nApply() {
    if (!isPacked()) return;
    var root = document.body;
    var keys = {}, texts = {};
    collect(root, keys, texts);
    var needKeys = Object.keys(keys).filter(function (k) { return !Object.prototype.hasOwnProperty.call(TR, k); });
    var needTexts = Object.keys(texts).filter(function (k) { return !Object.prototype.hasOwnProperty.call(TR, k); });
    var missing = needKeys.concat(needTexts.filter(function (t) { return needKeys.indexOf(t) < 0; }));
    if (!missing.length) { applyI18n(root); return; }
    if (missing.length > 400) missing = missing.slice(0, 400);
    TR_PENDING++;
    api({ mode: 'tr', lang: LANG, keys: missing })
      .then(function (r) {
        var map = r.map || {};
        Object.keys(map).forEach(function (k) { TR[k] = map[k]; });
        /* 사전에 없는 문장은 빈 문자열로 표시해 다시 묻지 않습니다 */
        missing.forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(TR, k)) TR[k] = ''; });
        applyI18n(document.body);
      })
      .catch(function () { })
      .then(function () { TR_PENDING--; });
  }
  function applyI18n(root) {
    if (!isPacked() || !root) return;
    applyNodes(root);
    try { applyOptionText(root); } catch (e) { }
    try { stripTermHan(root || document.body); } catch (e) { }
  }
  /* 선택 상자(option)의 글자도 그 언어로 — 값(value)은 그대로 둡니다 */
  function applyOptionText(root) {
    var opts = (root.querySelectorAll ? root.querySelectorAll('option') : []);
    for (var i = 0; i < opts.length; i++) {
      var o = opts[i], raw = o.textContent || '';
      if (!raw || !raw.trim()) continue;
      if (o.__i18nSrc === raw) continue;
      var hit = trLookup(normTxt(raw));
      if (hit && hit !== raw) o.textContent = hit;
      o.__i18nSrc = o.textContent;
    }
  }
  function applyNodes(el) {
    if (!el || el.nodeType !== 1 || I18N_SKIP[el.nodeName]) return;
    var kids = el.childNodes;
    for (var j = 0; j < kids.length; j++) {
      var c = kids[j];
      if (c.nodeType === 1) { applyAttrs(c); if (!I18N_SKIP[c.nodeName]) applyNodes(c); }
    }
    var mk = makeKey(el);
    if (mk.slots.length === 0 && mk.elems.length === 0) { applyLeaf(el); return; }
    var tr = trLookup(mk.key);
    if (tr == null || tr === '') { applyLeaf(el); return; }
    if (!mk.ok || !rebuildable(el)) { applyLeaf(el); return; }
    var html = String(tr).replace(/\{(\d+)\}/g, function (m, i) { var node = mk.slots[+i]; return node ? node.outerHTML : ''; })
      .replace(new RegExp(TOKEN + '(\\d+)' + TOKEN, 'g'), function (m, i) {
        var raw = mk.elems[+i] || '';
        var out = trLookup(raw);
        return (out == null || out === '' ? raw : out).replace(/[&<>]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]; });
      });
    if (el.__i18nHTML === LANG + '\u0000' + html) return;
    el.__i18nHTML = LANG + '\u0000' + html;
    el.innerHTML = html;
  }
  function applyLeaf(el) {
    var kids = el.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType !== 3) continue;
      var raw = n.nodeValue;
      if (!raw || !raw.trim()) continue;
      var hit = trLookup(normTxt(raw));
      if (hit && hit !== raw) n.nodeValue = hit;
    }
  }
  function applyAttrs(el) {
    if (!el || !el.getAttribute) return;
    ['title', 'aria-label', 'placeholder', 'alt'].forEach(function (a) {
      var v = el.getAttribute(a);
      if (!v || !v.trim()) return;
      var out = trLookup(normTxt(v));
      if (out && out !== v) el.setAttribute(a, out);
    });
  }
  function applyOptions() {
    var opts = document.querySelectorAll ? document.querySelectorAll('option') : [];
    return opts;
  }

  /* ── 18. 홈 화면에 추가(PWA) ─────────────────────────────────────── */
  var INSTALL = null;
  /* 안내 문구 — 8개 언어 (화면 문구) */
  var PWA_TXT = {
    ko: { btn: '📲 홈 화면에 바로 추가', title: '📲 홈 화면에 추가', kakao: '지금은 카톡 안에서 열려 있습니다. 오른쪽 위 ⋮ → 다른 브라우저로 열기 로 사파리·크롬에서 연 뒤 아래 순서대로 해 주십시오.', ios1: '공유 단추', ios1d: '사파리 아래 가운데의 공유 단추를 누릅니다', ios2: '홈 화면에 추가', ios2d: '목록을 내려 「홈 화면에 추가」를 고릅니다', ios3: '추가', ios3d: '오른쪽 위 「추가」를 누르면 끝', and1: '브라우저 메뉴', and1d: '크롬·삼성 인터넷 오른쪽 위 메뉴를 엽니다', and2: '홈 화면에 추가 / 앱 설치', and2d: '메뉴에서 고릅니다', and3: '설치', and3d: '「설치」를 누르면 끝', fine: '한 번 추가해 두면 아이콘만 눌러 바로 열립니다 — 카톡을 다시 찾지 않으셔도 됩니다.', pk: '피클 앱이 있으면 초대를 받아 그 안에서 쓰시고, 없으면 이 페이지를 홈 화면에 추가해 두십시오.' },
    en: { btn: '📲 Add to Home Screen', title: '📲 Add to Home Screen', kakao: 'You are inside KakaoTalk. Tap ⋮ at the top right → Open in another browser, then follow the steps below.', ios1: 'Share button', ios1d: 'Tap Share at the bottom of Safari', ios2: 'Add to Home Screen', ios2d: 'Scroll the list and choose “Add to Home Screen”', ios3: 'Add', ios3d: 'Tap “Add” at the top right', and1: 'Browser menu', and1d: 'Open the menu at the top right of Chrome or Samsung Internet', and2: 'Add to Home screen / Install app', and2d: 'Choose it from the menu', and3: 'Install', and3d: 'Tap “Install”', fine: 'Once added, one tap on the icon opens it — no need to find it in the chat again.', pk: 'If you use the Pickle app, accept the invitation and use it there. If not, add this page to your home screen.' },
    ja: { btn: '📲 ホーム画面に追加', title: '📲 ホーム画面に追加', kakao: 'いまカカオトークの中で開いています。右上の ⋮ →「他のブラウザで開く」で Safari・Chrome から開いてから、下の順に進めてください。', ios1: '共有ボタン', ios1d: 'Safari 下中央の共有ボタンを押します', ios2: 'ホーム画面に追加', ios2d: '一覧を下げて「ホーム画面に追加」を選びます', ios3: '追加', ios3d: '右上の「追加」を押すと完了です', and1: 'ブラウザのメニュー', and1d: 'Chrome・Samsung Internet の右上メニューを開きます', and2: 'ホーム画面に追加 / アプリをインストール', and2d: 'メニューから選びます', and3: 'インストール', and3d: '「インストール」を押すと完了です', fine: '一度追加すれば、アイコンを押すだけで開きます。チャットを探す必要はありません。', pk: 'Pickle アプリをお使いの方は招待を受けてそちらで、お持ちでない方はこのページをホーム画面に追加してください。' },
    'zh-CN': { btn: '📲 添加到主屏幕', title: '📲 添加到主屏幕', kakao: '当前在 KakaoTalk 中打开。请点右上角 ⋮ → 用其他浏览器打开，然后在 Safari 或 Chrome 中按下面的步骤操作。', ios1: '分享按钮', ios1d: '点 Safari 底部中间的分享按钮', ios2: '添加到主屏幕', ios2d: '向下滑动列表，选择“添加到主屏幕”', ios3: '添加', ios3d: '点右上角“添加”即可', and1: '浏览器菜单', and1d: '打开 Chrome 或三星浏览器右上角的菜单', and2: '添加到主屏幕 / 安装应用', and2d: '在菜单中选择', and3: '安装', and3d: '点“安装”即可', fine: '添加后点图标即可打开，不必再到聊天里寻找。', pk: '使用 Pickle 应用的话，请接受邀请在应用中使用；没有的话，请把本页添加到主屏幕。' },
    'zh-TW': { btn: '📲 加入主畫面', title: '📲 加入主畫面', kakao: '目前在 KakaoTalk 中開啟。請點右上角 ⋮ → 用其他瀏覽器開啟，然後在 Safari 或 Chrome 中依下列步驟操作。', ios1: '分享按鈕', ios1d: '點 Safari 底部中間的分享按鈕', ios2: '加入主畫面', ios2d: '向下滑動清單，選擇「加入主畫面」', ios3: '加入', ios3d: '點右上角「加入」即可', and1: '瀏覽器選單', and1d: '開啟 Chrome 或三星瀏覽器右上角的選單', and2: '加入主畫面 / 安裝應用程式', and2d: '在選單中選擇', and3: '安裝', and3d: '點「安裝」即可', fine: '加入後點圖示即可開啟，不必再到聊天裡尋找。', pk: '使用 Pickle 應用程式的話，請接受邀請在應用程式中使用；沒有的話，請把本頁加入主畫面。' },
    vi: { btn: '📲 Thêm vào màn hình chính', title: '📲 Thêm vào màn hình chính', kakao: 'Bạn đang mở trong KakaoTalk. Nhấn ⋮ ở góc trên bên phải → Mở bằng trình duyệt khác, rồi làm theo các bước bên dưới.', ios1: 'Nút chia sẻ', ios1d: 'Nhấn nút chia sẻ ở giữa phía dưới Safari', ios2: 'Thêm vào màn hình chính', ios2d: 'Kéo danh sách và chọn “Thêm vào màn hình chính”', ios3: 'Thêm', ios3d: 'Nhấn “Thêm” ở góc trên bên phải', and1: 'Menu trình duyệt', and1d: 'Mở menu ở góc trên bên phải Chrome hoặc Samsung Internet', and2: 'Thêm vào màn hình chính / Cài ứng dụng', and2d: 'Chọn mục này trong menu', and3: 'Cài đặt', and3d: 'Nhấn “Cài đặt”', fine: 'Sau khi thêm, chỉ cần nhấn biểu tượng là mở ngay — không phải tìm lại trong trò chuyện.', pk: 'Nếu bạn dùng ứng dụng Pickle, hãy nhận lời mời và dùng trong đó. Nếu không, hãy thêm trang này vào màn hình chính.' },
    es: { btn: '📲 Añadir a la pantalla de inicio', title: '📲 Añadir a la pantalla de inicio', kakao: 'Está abierto dentro de KakaoTalk. Pulsa ⋮ arriba a la derecha → Abrir en otro navegador y sigue los pasos de abajo.', ios1: 'Botón Compartir', ios1d: 'Pulsa Compartir en la parte inferior de Safari', ios2: 'Añadir a pantalla de inicio', ios2d: 'Desplaza la lista y elige «Añadir a pantalla de inicio»', ios3: 'Añadir', ios3d: 'Pulsa «Añadir» arriba a la derecha', and1: 'Menú del navegador', and1d: 'Abre el menú arriba a la derecha de Chrome o Samsung Internet', and2: 'Añadir a pantalla de inicio / Instalar aplicación', and2d: 'Elige esa opción en el menú', and3: 'Instalar', and3d: 'Pulsa «Instalar»', fine: 'Una vez añadido, se abre con un toque en el icono: no hace falta buscarlo en el chat.', pk: 'Si usas la app Pickle, acepta la invitación y úsala allí. Si no, añade esta página a la pantalla de inicio.' },
    fr: { btn: '📲 Ajouter à l’écran d’accueil', title: '📲 Ajouter à l’écran d’accueil', kakao: 'La page est ouverte dans KakaoTalk. Touchez ⋮ en haut à droite → Ouvrir dans un autre navigateur, puis suivez les étapes ci-dessous.', ios1: 'Bouton Partager', ios1d: 'Touchez Partager en bas de Safari', ios2: 'Sur l’écran d’accueil', ios2d: 'Faites défiler la liste et choisissez « Sur l’écran d’accueil »', ios3: 'Ajouter', ios3d: 'Touchez « Ajouter » en haut à droite', and1: 'Menu du navigateur', and1d: 'Ouvrez le menu en haut à droite de Chrome ou Samsung Internet', and2: 'Ajouter à l’écran d’accueil / Installer l’application', and2d: 'Choisissez cette option', and3: 'Installer', and3d: 'Touchez « Installer »', fine: 'Une fois ajouté, un seul toucher sur l’icône l’ouvre — plus besoin de le chercher dans la messagerie.', pk: 'Si vous avez l’application Pickle, acceptez l’invitation et utilisez-la là-bas. Sinon, ajoutez cette page à votre écran d’accueil.' }
  };
  function pwaTxt() { return PWA_TXT[LANG] || PWA_TXT.ko; }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); INSTALL = e; showInstall(true);
  });
  window.addEventListener('appinstalled', function () { INSTALL = null; showInstall(false); toast(LANG === 'ko' ? '홈 화면에 추가했습니다' : 'Added to your home screen'); });
  function isStandalone() {
    try { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch (e) { return false; }
  }
  function showInstall(on) {
    var b = document.getElementById('pwa-install');
    if (!b) return;
    b.textContent = pwaTxt().btn;
    b.hidden = !on || IS_MINI || isStandalone();
  }
  function installTap() {
    if (INSTALL) {
      INSTALL.prompt();
      INSTALL.userChoice.then(function () { INSTALL = null; showInstall(false); }).catch(function () { });
      return;
    }
    openInstallSheet();
  }
  function openInstallSheet() {
    var T = pwaTxt();
    var ua = navigator.userAgent || '';
    var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var kakao = /KAKAOTALK/i.test(ua);
    var body =
      '<div class="pwa-sheet" role="dialog" aria-label="' + esc(T.title) + '">' +
      '<div class="pwa-sheet-hd"><b>' + esc(T.title) + '</b><button type="button" class="pwa-x" data-pwa-close="1" aria-label="close">✕</button></div>' +
      (kakao ? '<p class="pwa-note">' + esc(T.kakao) + '</p>' : '') +
      (ios
        ? '<ol class="pwa-steps"><li><span class="pwa-ic">□↑</span><div><b>' + esc(T.ios1) + '</b><em>' + esc(T.ios1d) + '</em></div></li>' +
        '<li><span class="pwa-ic">＋</span><div><b>' + esc(T.ios2) + '</b><em>' + esc(T.ios2d) + '</em></div></li>' +
        '<li><span class="pwa-ic">✓</span><div><b>' + esc(T.ios3) + '</b><em>' + esc(T.ios3d) + '</em></div></li></ol>'
        : '<ol class="pwa-steps"><li><span class="pwa-ic">⋮</span><div><b>' + esc(T.and1) + '</b><em>' + esc(T.and1d) + '</em></div></li>' +
        '<li><span class="pwa-ic">＋</span><div><b>' + esc(T.and2) + '</b><em>' + esc(T.and2d) + '</em></div></li>' +
        '<li><span class="pwa-ic">✓</span><div><b>' + esc(T.and3) + '</b><em>' + esc(T.and3d) + '</em></div></li></ol>') +
      '<p class="pwa-fine">' + esc(T.fine) + '</p>' +
      '<p class="pwa-pk">☯ ' + esc(T.pk) + '</p>' +
      '</div>';
    var w = document.createElement('div');
    w.className = 'pwa-wrap'; w.id = 'pwa-wrap'; w.innerHTML = body;
    document.body.appendChild(w);
    w.addEventListener('click', function (ev) {
      if (ev.target === w || (ev.target.closest && ev.target.closest('[data-pwa-close]'))) closeInstallSheet();
    });
  }
  function closeInstallSheet() { var w = document.getElementById('pwa-wrap'); if (w && w.parentNode) w.parentNode.removeChild(w); }

  /* ── 19. 부팅 ────────────────────────────────────────────────────── */
  function boot() {
    try { var l = prefGet(K.lang); if (l && SR_LANGS.filter(function (x) { return x.v === l; }).length) LANG = l; } catch (e) { }
    try { document.documentElement.lang = (LANG === 'zh-CN' ? 'zh-Hans' : LANG === 'zh-TW' ? 'zh-Hant' : LANG); } catch (e) { }
    srLoad();
    diaryLoad(); chatLoad();
    try { SRS.self = prefGet(K.self) || ''; } catch (e) { }
    try {
      SRS.seen = prefGet(K.born) || '';
      if (!SRS.seen && !IS_MINI) { prefSet(K.born, todayStr()); SRS.seen = todayStr(); }
    } catch (e) { }

    /* 홈 자리 만들기 — 원래 앱과 같은 위치(패널 위) */
    var app = document.getElementById('app-root');
    if (app && !document.getElementById('srs-home')) {
      var host = document.createElement('div');
      host.id = 'srs-home';
      app.insertBefore(host, app.firstChild);
      document.body.classList.add('srs-on');
      var col = document.querySelector('.col-in');
      if (col && !col.querySelector('.srs-sheet-bar')) {
        var bar = document.createElement('div');
        bar.className = 'srs-sheet-bar';
        bar.innerHTML = '<b>☯ 운명 심화분석 · 명단</b><button type="button" class="srs-x" data-srs-close="1">닫고 홈으로</button>';
        col.insertBefore(bar, col.firstChild);
      }
    }
    /* 닫기 손짓 */
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t && t.closest && t.closest('[data-srs-close]')) { sheetOpen(false); ev.preventDefault(); }
    });
    /* 설치 단추 — 웹판에서는 화면 위쪽 흐름 안에 그대로 둡니다.
       떠 있는 단추(position:fixed)는 아래 단추·카드를 가리므로 쓰지 않습니다(2026-12-05).
       피클 미니앱 안에서는 홈 화면에 추가할 것이 없으므로 안내 째로 감춥니다. */
    var ib = document.getElementById('pwa-install');
    if (IS_MINI) {
      var pbox = document.getElementById('pwa-box');
      if (pbox) pbox.hidden = true;
    } else if (ib) {
      ib.textContent = pwaTxt().btn;
      ib.addEventListener('click', installTap);
    }
    showInstall(!isStandalone());

    try { swBoot(); } catch (e) { }
    initStore(function () {
      persLoad(function () {
        repaintBoth();
        /* 서울 서버 보관(2단계) — 로그인한 적이 있으면 이어서 맞춥니다 */
        try { if (!IS_MINI && window.SAJU_CLOUD) window.SAJU_CLOUD.boot(CLOUD_ADAPTER); } catch (e) { }
      });
    });
  }

  /* 홈 화면 앱(PWA) — sw.js 등록. 새 배포는 network-first 로 다음 열람에 자동 반영됩니다. */
  function swBoot() {
    if (IS_MINI) return;                       /* 미니앱에는 sw.js 가 없습니다 */
    if (!('serviceWorker' in navigator)) return;
    try {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        try { reg.update(); } catch (e) { }
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', function () {
            if (w.state === 'installed' && navigator.serviceWorker.controller) {
              toast(LANG === 'ko' ? '새 화면이 준비되었습니다 — 앱을 다시 열면 적용됩니다' : 'A new version is ready — reopen the app to apply');
            }
          });
        });
      }).catch(function () { });
    } catch (e) { }
  }

  /* 문서 손짓 */
  document.addEventListener('click', onClick);
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t || !t.id) return;
    if (t.id === 'sr-q') { SR.q = String(t.value || ''); clearTimeout(onClick._q); onClick._q = setTimeout(function () { paintPanel(); }, 260); return; }
    if (t.id === 'sr-f-placeq') { clearTimeout(onClick._c); onClick._c = setTimeout(citySearch, 120); return; }
    if (t.id === 'sr-f-y') { formDate(); return; }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t) return;
    if (t.id === 'saju-lang' || t.id === 'saju-lang-home') { setLang(t.value); return; }
    if (t.id === 'sr-file') { importFile(t.files && t.files[0]); t.value = ''; return; }
    if (t.id === 'sr-f-place') {
      SR.placeManual = true;
      var row = null;
      try { row = (window.SAJU_PLACES || {})[t.value]; } catch (e) { row = null; }
      if (row) {
        var le = document.getElementById('sr-f-lon'), te = document.getElementById('sr-f-tz');
        if (le) le.value = String(row[1]);
        if (te) te.value = row[2] || 'Asia/Seoul';
      }
      return;
    }
    if (t.id === 'sr-f-tz') { SR.placeManual = true; return; }
    if (t.id === 'sr-f-rel') { var rw = document.getElementById('sr-f-relcw'); if (rw) rw.style.display = (t.value === '기타') ? '' : 'none'; return; }
    if (t.getAttribute && t.getAttribute('data-iu') === 'allrelchg') {
      /* 전체 명단 창의 관계 바꾸기 — 44차 이후 손짓이 없어 먹통이었습니다 */
      var rid = t.getAttribute('data-id');
      if (rid) { srUpdate(rid, { rel: t.value }); openAllList(); }
      return;
    }
    if (t.id === 'sr-memo-ta') { if (SR.sel) srUpdate(SR.sel, { memo: t.value }); return; }
    if (t.id === 'sr-f-cal') {
      /* 양/음력 — 고른 대로 폼을 다시 그립니다(입력값은 SR.form 에 보관) */
      SR.form = Object.assign({}, SR.form || {}, {
        name: gv('sr-f-name'), rel: gv('sr-f-rel'), relCustom: gv('sr-f-relc'), sex: gv('sr-f-sex'),
        cal: t.value, date: formDate(), leap: gv('sr-f-leap'), hour: gv('sr-f-hour'), min: gv('sr-f-min'),
        bplace: gv('sr-f-place'), blon: gv('sr-f-lon'), btz: gv('sr-f-tz'), sajuManual: gv('sr-f-saju'), memo: gv('sr-f-memo')
      });
      paintForm(); return;
    }
    if (t.id === 'sr-f-y' || t.id === 'sr-f-m' || t.id === 'sr-f-d') { formDate(); return; }
  });
  document.addEventListener('keydown', function (ev) {
    var t = ev.target;
    if (!t || !t.id) return;
    if (ev.key === 'Escape') { closeExpMenu(); closeInstallSheet(); closeAllList(); return; }
    if (ev.key === 'Enter' && t.id === 'srs-ask-in') { ev.preventDefault(); askDosa(t.value); return; }
    var m = /^sr-qa-(easy|deep)-in$/.exec(t.id);
    if (ev.key === 'Enter' && m) { ev.preventDefault(); askQa(m[1], t.value); return; }
    if (ev.key === 'Enter' && t.id === 'sr-gn-in') { ev.preventDefault(); askGn(t.value); return; }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* 바깥에서 쓰는 문 */
  window.SAJU = {
    paint: repaintBoth, panel: paintPanel, detail: paintDetail, home: paintHome,
    lang: function () { return LANG; }, setLang: setLang,
    state: function () { return SR; }, home_state: function () { return SRS; }
  };
})();
