/* ☯ 사주명리 — 홈 화면 앱(PWA)용 최소 Service Worker (2026-12-02)
   ─────────────────────────────────────────────────────────────────────
   [방침 — network-first]
     늘 새 파일을 먼저 받아 옵니다. 새로 배포한 화면이 예전 저장본에 가려지지
     않도록 하기 위해서입니다. 인터넷이 끊겼을 때만 저장해 둔 것을 씁니다.
   [저장 범위]
     이 사이트(같은 출처)의 GET 요청만, 그것도 정상(200) 응답만 저장합니다.
     개인 사주 명단은 localStorage 에 있고, 로그인하면 암호문으로만 서버에 오릅니다.
   [바뀌면]
     CACHE 이름 끝의 숫자를 올리면 옛 저장본을 지우고 새로 시작합니다. */
var CACHE = 'saju-pwa-v14';   /* 46차 다듬기 — 첫 화면 '검증 보기'·'확인·수정' 단추 손짓(2026-12-08) */
var SHELL = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', function(e){
  try{ self.skipWaiting(); }catch(err){}
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return c.addAll(SHELL).catch(function(){});
    })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; })
        .map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

/* 새 버전 배너에서 '지금 바로 새로고침'을 누르면 기다리는 워커를 곧바로 올립니다 */
self.addEventListener('message', function(e){
  if(e && e.data && e.data.type === 'SKIP_WAITING'){
    try{ self.skipWaiting(); }catch(err){}
  }
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(!req || req.method !== 'GET') return;
  var url;
  try{ url = new URL(req.url); }catch(err){ return; }
  if(url.origin !== self.location.origin) return;      /* 바깥 사이트 그림·링크는 건드리지 않습니다 */

  e.respondWith(
    fetch(req).then(function(res){
      if(res && res.status === 200 && res.type === 'basic'){
        var copy = res.clone();
        var key = url.origin + url.pathname;             /* ?v=해시 가 붙어도 한 벌만 저장 */
        caches.open(CACHE).then(function(c){ c.put(key, copy); }).catch(function(){});
      }
      return res;
    }).catch(function(){
      return caches.match(req, {ignoreSearch: true}).then(function(hit){
        if(hit) return hit;
        if(url.pathname.slice(-1) === '/' || /\/index\.html$/.test(url.pathname)){
          return caches.match('./index.html');
        }
        return caches.match('./');
      });
    })
  );
});
