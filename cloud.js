/* ═══════════════════════════════════════════════════════════════════════
   ☯ 사주도사 — 서울 서버 보관 (2단계 · 2026-12-07)

   [무엇을 하나]
     · 이메일 매직링크로 로그인합니다(Supabase Auth · gaonjari-backend 서울).
     · 로그인하면 내 사주 명단(사람)은 `saju_charts`, 일기·대화·보관함은
       `saju_personal` 에 **앱에서 AES-256-GCM 으로 잠근 암호문**으로만 올립니다.
     · 잠그는 열쇠(보관 암호)는 이 기기 밖으로 나가지 않습니다.
       → DB 가 통째로 새도 내용은 암호문이고, 서버도 읽지 못합니다.
     · 로그인하지 않으면 지금과 똑같이 이 브라우저(localStorage)에만 남습니다.
       첫 체험은 설치·가입·결제 없이 그대로 됩니다.

   [지키는 것]
     · 브라우저에는 공개 anon 키만 씁니다. service_role(비밀) 키는 넣지 않습니다.
     · 남의 줄은 서버 RLS(auth.uid() = owner_id)가 막습니다 — 코드가 아니라 DB 가.
     · 기기에 있던 기록은 지우지 않고, 서버에 사본을 더합니다(양쪽을 합칩니다).
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var CFG = window.SAJU_CFG || {};
  var ORIGIN = (function () {
    try { return new URL(CFG.url || '').origin; } catch (e) { return 'https://tygoqtirwodclwdnyfaw.supabase.co'; }
  })();
  var ANON = CFG.key || '';

  var LS = {
    session: 'saju_cloud_session_v1',
    vault: 'saju_cloud_vault_v1'      /* { pass, salt } — 이 기기에만 */
  };
  var PBKDF2_IT = 250000;
  var ENC_V = 1;

  var S = {
    ready: false, user: null, mode: 'off',      /* off | sent | passNew | passAsk | on */
    busy: false, err: '', note: '', lastAt: 0,
    pass: '', salt: '', key: null, keyTag: ''
  };
  var A = null;           /* 앱 연결(사주.js 가 넣어 줌) */
  var CIPH = {};          /* 사람별 암호문 캐시 — 바뀐 것만 다시 잠급니다 */
  var TIMER = { roster: 0, personal: 0 };
  var PULLED = false;

  /* ── 언어 ─────────────────────────────────────────────────────────── */
  var TXT = {
    ko: {
      btn: '서버 저장', title: '서버에 잠가 두기', sub: '폰을 바꿔도 내 사주가 그대로',
      lede: '이메일로 한 번만 로그인하면 내 사주·새 사람·일기를 서울 서버에 암호문으로 잠가 둡니다. 열쇠는 이 기기에만 있어 서버도 내용을 읽지 못합니다.',
      email: '이메일 주소', send: '로그인 링크 보내기',
      sent: '메일을 보냈습니다. 받은편지함에서 로그인 링크를 눌러 이 화면으로 돌아와 주십시오.',
      resend: '다시 보내기',
      passNewT: '보관 암호를 정해 주십시오',
      passNewL: '서버에 올리기 전에 이 암호로 잠급니다. 서버에는 암호문만 남습니다. 잊으시면 되찾을 수 없습니다.',
      passAskT: '보관 암호를 넣어 주십시오',
      passAskL: '이미 서버에 잠가 둔 기록이 있습니다. 그때 정한 암호가 있어야 열 수 있습니다.',
      pass: '보관 암호 (4자 이상)', pass2: '한 번 더', start: '시작하기', unlock: '열기',
      wrong: '암호가 맞지 않습니다.', short: '4자 이상으로 정해 주십시오.',
      on: '서버에 잠김', last: '마지막 저장', people: '사람', diary: '일기',
      sync: '지금 저장', out: '로그아웃', outNote: '로그아웃해도 이 기기의 기록은 그대로 남습니다.',
      offNote: '로그인하지 않아도 사주 보기는 그대로 됩니다. 기록은 이 브라우저에만 남습니다.',
      working: '서버와 주고받는 중…',
      fail: '서버에 닿지 않았습니다. 잠시 뒤 다시 시도해 주십시오.', done: '서버에 저장했습니다.',
      merged: '서버에서 사람 {n}명을 더했습니다.'
    },
    en: {
      btn: 'Cloud save', title: 'Keep it on the server', sub: 'Your charts survive a new phone',
      lede: 'Sign in once with your email and your charts, people and diary are kept on a Seoul server, locked as ciphertext. The key stays on this device, so even the server cannot read them.',
      email: 'Email address', send: 'Send sign-in link',
      sent: 'Sent. Open the sign-in link in your inbox and come back to this screen.',
      resend: 'Send again',
      passNewT: 'Choose a vault passphrase',
      passNewL: 'Records are locked with this passphrase before they leave this device. Only ciphertext reaches the server. If you lose it, it cannot be recovered.',
      passAskT: 'Enter your vault passphrase',
      passAskL: 'This account already has records on the server. Enter the passphrase you chose then.',
      pass: 'Vault passphrase (4+ characters)', pass2: 'Once more', start: 'Start', unlock: 'Unlock',
      wrong: 'That passphrase does not match.', short: 'Use at least 4 characters.',
      on: 'Locked on the server', last: 'Last saved', people: 'people', diary: 'diary entries',
      sync: 'Save now', out: 'Sign out', outNote: 'Signing out keeps this device’s records as they are.',
      offNote: 'You can read charts without signing in. Records then stay only in this browser.',
      working: 'Talking to the server…',
      fail: 'Could not reach the server. Please try again in a moment.', done: 'Saved to the server.',
      merged: 'Added {n} people from the server.'
    },
    ja: {
      btn: 'サーバー保管', title: 'サーバーに保管', sub: '機種を変えても命式はそのまま',
      lede: 'メールで一度ログインすると、命式・人物・日記をソウルのサーバーに暗号文で保管します。鍵はこの端末だけにあり、サーバーでも内容は読めません。',
      email: 'メールアドレス', send: 'ログインリンクを送る',
      sent: '送信しました。受信箱のログインリンクを開き、この画面に戻ってください。',
      resend: 'もう一度送る',
      passNewT: '保管パスフレーズを決めてください',
      passNewL: 'サーバーに送る前にこのパスフレーズで暗号化します。サーバーには暗号文だけが残ります。忘れると復元できません。',
      passAskT: '保管パスフレーズを入力してください',
      passAskL: 'このアカウントには既にサーバーの記録があります。そのとき決めたパスフレーズが必要です。',
      pass: '保管パスフレーズ（4文字以上）', pass2: 'もう一度', start: '開始', unlock: '開く',
      wrong: 'パスフレーズが違います。', short: '4文字以上で決めてください。',
      on: 'サーバーに保管中', last: '最終保存', people: '人', diary: '日記',
      sync: '今すぐ保存', out: 'ログアウト', outNote: 'ログアウトしてもこの端末の記録はそのまま残ります。',
      offNote: 'ログインしなくても命式は見られます。記録はこのブラウザにだけ残ります。',
      working: 'サーバーとやり取りしています…',
      fail: 'サーバーにつながりませんでした。しばらくしてからお試しください。', done: 'サーバーに保存しました。',
      merged: 'サーバーから{n}人を加えました。'
    },
    'zh-CN': {
      btn: '服务器保存', title: '保存在服务器', sub: '换手机也能接着看',
      lede: '用邮箱登录一次，命盘、人物和日记就会以密文保存在首尔服务器。密钥只留在本机，服务器也读不到内容。',
      email: '邮箱地址', send: '发送登录链接',
      sent: '已发送。请在收件箱打开登录链接，再回到这个画面。',
      resend: '重新发送',
      passNewT: '请设置保管密码',
      passNewL: '上传前先用这个密码加密，服务器只保留密文。忘记后无法找回。',
      passAskT: '请输入保管密码',
      passAskL: '此账户在服务器上已有记录，需要当时设置的密码才能打开。',
      pass: '保管密码（4位以上）', pass2: '再输入一次', start: '开始', unlock: '打开',
      wrong: '密码不正确。', short: '请设置4位以上。',
      on: '已锁存于服务器', last: '最后保存', people: '人', diary: '篇日记',
      sync: '立即保存', out: '退出登录', outNote: '退出后，本机的记录仍然保留。',
      offNote: '不登录也能照常看命盘。记录只留在本浏览器。',
      working: '正在与服务器同步…',
      fail: '连接不到服务器，请稍后再试。', done: '已保存到服务器。',
      merged: '已从服务器加入{n}人。'
    },
    'zh-TW': {
      btn: '伺服器保存', title: '保存在伺服器', sub: '換手機也能接著看',
      lede: '用電子郵件登入一次，命盤、人物與日記就會以密文保存在首爾伺服器。金鑰只留在本機，伺服器也讀不到內容。',
      email: '電子郵件地址', send: '傳送登入連結',
      sent: '已傳送。請在收件匣開啟登入連結，再回到這個畫面。',
      resend: '重新傳送',
      passNewT: '請設定保管密碼',
      passNewL: '上傳前先用這個密碼加密，伺服器只保留密文。忘記後無法找回。',
      passAskT: '請輸入保管密碼',
      passAskL: '此帳號在伺服器上已有紀錄，需要當時設定的密碼才能開啟。',
      pass: '保管密碼（4字以上）', pass2: '再輸入一次', start: '開始', unlock: '開啟',
      wrong: '密碼不正確。', short: '請設定4字以上。',
      on: '已鎖存於伺服器', last: '最後儲存', people: '人', diary: '篇日記',
      sync: '立即儲存', out: '登出', outNote: '登出後，本機的紀錄仍然保留。',
      offNote: '不登入也能照常看命盤。紀錄只留在本瀏覽器。',
      working: '正在與伺服器同步…',
      fail: '連不到伺服器，請稍後再試。', done: '已儲存到伺服器。',
      merged: '已從伺服器加入{n}人。'
    },
    vi: {
      btn: 'Lưu máy chủ', title: 'Lưu trên máy chủ', sub: 'Đổi điện thoại vẫn còn',
      lede: 'Đăng nhập bằng email một lần, lá số, người thân và nhật ký được lưu trên máy chủ ở Seoul dưới dạng mã hóa. Chìa khóa chỉ ở máy này, máy chủ cũng không đọc được.',
      email: 'Địa chỉ email', send: 'Gửi liên kết đăng nhập',
      sent: 'Đã gửi. Hãy mở liên kết trong hộp thư rồi quay lại màn hình này.',
      resend: 'Gửi lại',
      passNewT: 'Hãy đặt mật khẩu lưu trữ',
      passNewL: 'Dữ liệu được khóa bằng mật khẩu này trước khi rời máy. Máy chủ chỉ nhận bản mã. Quên là không lấy lại được.',
      passAskT: 'Nhập mật khẩu lưu trữ',
      passAskL: 'Tài khoản này đã có dữ liệu trên máy chủ. Cần mật khẩu đã đặt khi đó.',
      pass: 'Mật khẩu lưu trữ (từ 4 ký tự)', pass2: 'Nhập lại', start: 'Bắt đầu', unlock: 'Mở',
      wrong: 'Mật khẩu không đúng.', short: 'Hãy dùng ít nhất 4 ký tự.',
      on: 'Đã khóa trên máy chủ', last: 'Lần lưu cuối', people: 'người', diary: 'nhật ký',
      sync: 'Lưu ngay', out: 'Đăng xuất', outNote: 'Đăng xuất vẫn giữ dữ liệu trên máy này.',
      offNote: 'Không đăng nhập vẫn xem lá số bình thường. Dữ liệu chỉ nằm trong trình duyệt này.',
      working: 'Đang trao đổi với máy chủ…',
      fail: 'Không kết nối được máy chủ. Hãy thử lại sau.', done: 'Đã lưu lên máy chủ.',
      merged: 'Đã thêm {n} người từ máy chủ.'
    },
    es: {
      btn: 'Guardar', title: 'Guardado en el servidor', sub: 'Tu carta sigue al cambiar de teléfono',
      lede: 'Con un solo inicio de sesión por correo, tus cartas, personas y diario se guardan en un servidor de Seúl cifrados. La clave queda en este dispositivo: ni el servidor puede leerlos.',
      email: 'Correo electrónico', send: 'Enviar enlace de acceso',
      sent: 'Enviado. Abre el enlace en tu correo y vuelve a esta pantalla.',
      resend: 'Enviar otra vez',
      passNewT: 'Elige una contraseña de bóveda',
      passNewL: 'Los datos se cifran con esta contraseña antes de salir del dispositivo. Al servidor solo llega el texto cifrado. Si la olvidas, no se puede recuperar.',
      passAskT: 'Introduce tu contraseña de bóveda',
      passAskL: 'Esta cuenta ya tiene datos en el servidor. Hace falta la contraseña que elegiste entonces.',
      pass: 'Contraseña de bóveda (4 o más)', pass2: 'Una vez más', start: 'Empezar', unlock: 'Abrir',
      wrong: 'La contraseña no coincide.', short: 'Usa al menos 4 caracteres.',
      on: 'Guardado cifrado en el servidor', last: 'Último guardado', people: 'personas', diary: 'entradas del diario',
      sync: 'Guardar ahora', out: 'Salir', outNote: 'Al salir, los datos de este dispositivo se quedan como están.',
      offNote: 'Puedes ver cartas sin iniciar sesión. Los datos quedan solo en este navegador.',
      working: 'Hablando con el servidor…',
      fail: 'No se pudo conectar con el servidor. Inténtalo de nuevo en un momento.', done: 'Guardado en el servidor.',
      merged: 'Se añadieron {n} personas desde el servidor.'
    },
    fr: {
      btn: 'Sauver', title: 'Gardé sur le serveur', sub: 'Votre carte vous suit d’un téléphone à l’autre',
      lede: 'Une seule connexion par e-mail et vos cartes, vos proches et votre journal sont conservés sur un serveur à Séoul, chiffrés. La clé reste sur cet appareil : le serveur ne peut pas les lire.',
      email: 'Adresse e-mail', send: 'Envoyer le lien de connexion',
      sent: 'Envoyé. Ouvrez le lien reçu dans votre boîte et revenez à cet écran.',
      resend: 'Renvoyer',
      passNewT: 'Choisissez une phrase secrète',
      passNewL: 'Les données sont chiffrées avec cette phrase avant de quitter l’appareil. Le serveur ne reçoit que le texte chiffré. Si vous l’oubliez, rien ne peut la retrouver.',
      passAskT: 'Saisissez votre phrase secrète',
      passAskL: 'Ce compte a déjà des données sur le serveur. Il faut la phrase choisie à ce moment-là.',
      pass: 'Phrase secrète (4 caractères ou plus)', pass2: 'Encore une fois', start: 'Commencer', unlock: 'Ouvrir',
      wrong: 'La phrase ne correspond pas.', short: 'Utilisez au moins 4 caractères.',
      on: 'Chiffré sur le serveur', last: 'Dernier enregistrement', people: 'personnes', diary: 'notes de journal',
      sync: 'Enregistrer', out: 'Se déconnecter', outNote: 'La déconnexion laisse les données de cet appareil en place.',
      offNote: 'Vous pouvez consulter les cartes sans connexion. Les données restent alors dans ce navigateur.',
      working: 'Échange avec le serveur…',
      fail: 'Serveur injoignable. Réessayez dans un instant.', done: 'Enregistré sur le serveur.',
      merged: 'Ajout de {n} personnes depuis le serveur.'
    }
  };
  function T(k) {
    var lang = 'ko';
    try { lang = (A && A.lang && A.lang()) || 'ko'; } catch (e) { }
    var d = TXT[lang] || TXT.ko;
    var v = d[k];
    if (v == null) v = TXT.ko[k];
    return v == null ? k : v;
  }

  /* ── 작은 도구 ────────────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function b64(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }
  function unb64(str) {
    var bin = atob(str), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function nowSec() { return Math.floor(Date.now() / 1000); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { } }
  function toast(t, err) { try { A && A.toast && A.toast(t, err); } catch (e) { } }

  /* ── 서버 통신 ────────────────────────────────────────────────────── */
  function request(path, opt) {
    opt = opt || {};
    var h = { apikey: ANON };
    var token = opt.token || '';
    h.Authorization = 'Bearer ' + (token || ANON);
    if (opt.body !== undefined) h['Content-Type'] = 'application/json';
    if (opt.prefer) h.Prefer = opt.prefer;
    return fetch(ORIGIN + path, {
      method: opt.method || 'GET',
      headers: h,
      body: opt.body === undefined ? undefined : JSON.stringify(opt.body),
      cache: 'no-store'
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
        if (!r.ok) {
          var m = (j && (j.msg || j.message || j.error_description || j.error)) || ('서버 응답 ' + r.status);
          var err = new Error(String(m));
          err.status = r.status;
          err.data = j;
          throw err;
        }
        return j;
      });
    });
  }

  /* ── 세션 ─────────────────────────────────────────────────────────── */
  var SESSION = null;
  function sessionGet() {
    if (SESSION) return SESSION;
    try { SESSION = JSON.parse(lsGet(LS.session) || 'null'); } catch (e) { SESSION = null; }
    return SESSION;
  }
  function sessionSet(s) {
    SESSION = s || null;
    if (s) lsSet(LS.session, JSON.stringify(s)); else lsDel(LS.session);
    S.user = s ? s.user : null;
    return s;
  }
  function sessionFresh(s) {
    var exp = (s && s.expires_at) || 0;
    return exp - 60 > nowSec();
  }
  function refreshToken(s) {
    if (!s || !s.refresh_token) return Promise.reject(new Error('no_refresh'));
    return request('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', body: { refresh_token: s.refresh_token }, prefer: ''
    }).then(function (d) {
      return sessionSet({
        access_token: d.access_token, refresh_token: d.refresh_token,
        expires_at: d.expires_at || (nowSec() + (d.expires_in || 3600)), user: d.user
      });
    });
  }
  function tokenReady() {
    var s = sessionGet();
    if (!s) return Promise.reject(new Error('not_signed_in'));
    if (sessionFresh(s)) return Promise.resolve(s);
    return refreshToken(s);
  }

  /* ── 잠금 (AES-256-GCM · PBKDF2-SHA256) ──────────────────────────── */
  function deriveKey(pass, saltB64, tag) {
    if (S.key && S.keyTag === tag) return Promise.resolve(S.key);
    var base = crypto.subtle.importKey('raw', new TextEncoder().encode(String(pass)), 'PBKDF2', false, ['deriveKey']);
    return base.then(function (bk) {
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: unb64(saltB64), iterations: PBKDF2_IT, hash: 'SHA-256' },
        bk, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
      );
    }).then(function (k) {
      S.key = k; S.keyTag = tag;
      return k;
    });
  }
  function vaultSave(pass, salt) {
    S.pass = pass; S.salt = salt;
    lsSet(LS.vault, JSON.stringify({ pass: pass, salt: salt }));
  }
  function vaultLoad() {
    try {
      var v = JSON.parse(lsGet(LS.vault) || 'null');
      if (v && v.pass && v.salt) { S.pass = v.pass; S.salt = v.salt; return true; }
    } catch (e) { }
    return false;
  }
  function vaultClear() { S.pass = ''; S.salt = ''; S.key = null; S.keyTag = ''; lsDel(LS.vault); }
  function newSalt() {
    var b = crypto.getRandomValues(new Uint8Array(16));
    return b64(b);
  }
  function lock(obj) {
    var salt = S.salt, pass = S.pass;
    var tag = salt + '|' + pass;
    return deriveKey(pass, salt, tag).then(function (k) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(JSON.stringify(obj)))
        .then(function (ct) {
          return JSON.stringify({
            v: ENC_V, alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', it: PBKDF2_IT,
            salt: salt, iv: b64(iv), ct: b64(ct)
          });
        });
    });
  }
  function unlock(cipher) {
    var box;
    try { box = JSON.parse(cipher); } catch (e) { return Promise.reject(new Error('bad_cipher')); }
    var tag = box.salt + '|' + S.pass;
    return deriveKey(S.pass, box.salt, tag).then(function (k) {
      return crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: unb64(box.iv) }, k, unb64(box.ct)
      );
    }).then(function (pt) {
      S.saltSeen = box.salt;
      return JSON.parse(new TextDecoder().decode(pt));
    });
  }

  /* ── 자료 올리기/내리기 ──────────────────────────────────────────── */
  function people() {
    var list = [];
    try {
      list = (A && A.roster ? A.roster() : []) || [];
    } catch (e) { list = []; }
    return list;
  }
  function chartRow(rec, cipher) {
    var sex = rec.sex === '남' ? 'm' : rec.sex === '여' ? 'f' : null;
    return {
      owner_id: S.user.id,
      alias: String(rec.name || '이름 없음').slice(0, 80),
      relation: rec.rel || null,
      gender: sex,
      birth_date: /^\d{4}-\d{2}-\d{2}$/.test(String(rec.date || '')) ? rec.date : null,
      time_known: !!String(rec.hour == null ? '' : rec.hour).length,
      cipher: cipher,
      enc_version: ENC_V,
      engine_version: '3축-v1'
    };
  }
  function pushRoster() {
    var list = people();
    var s = sessionGet();
    if (!s) return Promise.resolve();
    return tokenReady().then(function (s2) {
      var jobs = list.map(function (rec) {
        if (!rec || !rec.name) return Promise.resolve();
        var cacheKey = String(rec.cid || rec.id || '') + '|' + String(rec.updated || rec.at || '');
        var p;
        if (CIPH[rec.id] && CIPH[rec.id].tag === cacheKey) p = Promise.resolve(CIPH[rec.id].cipher);
        else {
          p = lock(rec).then(function (c) {
            CIPH[rec.id] = { tag: cacheKey, cipher: c };
            return c;
          });
        }
        return p.then(function (cipher) {
          var row = chartRow(rec, cipher);
          if (rec.cid) {
            return request('/rest/v1/saju_charts?id=eq.' + encodeURIComponent(rec.cid), {
              method: 'PATCH', body: row, token: s2.access_token, prefer: 'return=minimal'
            });
          }
          return request('/rest/v1/saju_charts', {
            method: 'POST', body: row, token: s2.access_token, prefer: 'return=representation'
          }).then(function (rows) {
            var got = rows && rows[0];
            if (got && got.id && A.setCid) A.setCid(rec.id, got.id);
          });
        });
      });
      /* 한 사람이 실패해도 나머지는 올라가게 */
      return Promise.all(jobs.map(function (p) { return p.catch(function () { }); }));
    });
  }
  function pushPersonal(kind, obj) {
    var s = sessionGet();
    if (!s) return Promise.resolve();
    return tokenReady().then(function (s2) {
      return lock(obj).then(function (cipher) {
        return request('/rest/v1/saju_personal?on_conflict=owner_id,kind', {
          method: 'POST', token: s2.access_token, prefer: 'resolution=merge-duplicates,return=minimal',
          body: { owner_id: s2.user.id, kind: kind, cipher: cipher, enc_version: ENC_V }
        });
      });
    });
  }
  function pullAll() {
    return tokenReady().then(function (s2) {
      var t = s2.access_token;
      return Promise.all([
        request('/rest/v1/saju_charts?select=id,alias,relation,gender,birth_date,time_known,cipher,engine_version,created_at,updated_at&order=created_at.asc', { token: t }),
        request('/rest/v1/saju_personal?select=kind,cipher,updated_at', { token: t })
      ]).then(function (res) {
        var rows = res[0] || [], pers = res[1] || [];
        var out = { roster: [], diary: null, chat: null, arch: null };
        var chain = Promise.resolve();
        rows.forEach(function (row) {
          chain = chain.then(function () {
            if (!row || !row.cipher) return;
            return unlock(row.cipher).then(function (rec) {
              rec = rec || {};
              rec.cid = row.id;
              if (!rec.name && row.alias) rec.name = row.alias;
              out.roster.push(rec);
            }).catch(function () { out.locked = true; });
          });
        });
        pers.forEach(function (row) {
          chain = chain.then(function () {
            if (!row || !row.cipher) return;
            return unlock(row.cipher).then(function (obj) {
              if (row.kind === 'diary') out.diary = obj;
              else if (row.kind === 'chat') out.chat = obj;
              else if (row.kind === 'archive') out.arch = obj;
            }).catch(function () { out.locked = true; });
          });
        });
        return chain.then(function () { return out; });
      });
    });
  }
  function countRemote() {
    return tokenReady().then(function (s2) {
      var t = s2.access_token;
      return Promise.all([
        request('/rest/v1/saju_charts?select=id', { token: t }).catch(function () { return []; }),
        request('/rest/v1/saju_personal?select=kind', { token: t }).catch(function () { return []; })
      ]).then(function (r) { return ((r[0] || []).length + (r[1] || []).length); });
    });
  }

  /* ── 동기화 흐름 ─────────────────────────────────────────────────── */
  function queue(what) {
    if (!S.user || S.mode !== 'on' || !S.pass) return;
    if (what === 'personal') {
      clearTimeout(TIMER.personal);
      TIMER.personal = setTimeout(flushPersonal, 1800);
    } else {
      clearTimeout(TIMER.roster);
      TIMER.roster = setTimeout(function () {
        pushRoster().then(markSaved).catch(function () { });
      }, 1500);
    }
  }
  function flushPersonal() {
    if (!S.user || !S.pass) return Promise.resolve();
    var jobs = [];
    try { jobs.push(pushPersonal('diary', A.diary())); } catch (e) { }
    try { jobs.push(pushPersonal('chat', A.chat())); } catch (e) { }
    try { jobs.push(pushPersonal('archive', A.arch())); } catch (e) { }
    return Promise.all(jobs.map(function (p) { return p.catch(function () { }); })).then(markSaved);
  }
  function markSaved() {
    S.lastAt = Date.now();
    paint();
  }

  function afterLogin() {
    S.mode = 'on';
    if (!vaultLoad()) {
      /* 이 계정에 이미 서버 기록이 있으면 '열기', 없으면 '새 암호' */
      return countRemote().then(function (n) {
        S.mode = n > 0 ? 'passAsk' : 'passNew';
        paint();
      }).catch(function () { S.mode = 'passNew'; paint(); });
    }
    return syncNow(true);
  }

  function syncNow(first) {
    if (!S.user) return Promise.resolve();
    S.busy = true; S.err = ''; paint();
    return pullAll().then(function (out) {
      PULLED = true;
      if (out.locked) {
        S.busy = false;
        S.mode = 'passAsk';
        S.err = T('wrong');
        paint();
        return;
      }
      var added = 0;
      try { added = A.merge(out) || 0; } catch (e) { }
      S.mode = 'on';
      return pushRoster().then(flushPersonal).then(function () {
        S.busy = false;
        S.lastAt = Date.now();
        S.note = added > 0 ? T('merged').replace('{n}', added) : '';
        paint();
        if (first && added > 0) toast(S.note);
      });
    }).catch(function (e) {
      S.busy = false;
      if (e && (e.status === 401 || e.status === 403)) {
        /* 세션이 더 이상 유효하지 않습니다(계정 삭제·토큰 폐지) — 로그인 화면으로 */
        sessionSet(null); S.mode = 'off'; S.err = ''; paint(); return;
      }
      S.err = (e && e.message === 'not_signed_in') ? '' : T('fail');
      if (e && e.message === 'not_signed_in') { sessionSet(null); S.mode = 'off'; }
      paint();
    });
  }

  /* ── 화면 ─────────────────────────────────────────────────────────── */
  var CSS = [
    '#cl-sheet{position:fixed;inset:0;z-index:95;display:none}',
    '#cl-sheet.on{display:block}',
    '.cl-mask{position:absolute;inset:0;background:rgba(10,26,20,.42);backdrop-filter:blur(2px)}',
    '.cl-card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94vw,420px);max-height:86vh;overflow:auto;',
    'background:#fff;border-radius:20px;box-shadow:0 18px 60px rgba(8,30,22,.28);padding:20px 18px calc(18px + env(safe-area-inset-bottom));color:#16241e}',
    '.cl-x{position:absolute;right:10px;top:10px;border:0;background:transparent;font-size:1.1rem;color:#7b8a82;padding:8px;cursor:pointer}',
    '.cl-hd{font-size:1.14rem;font-weight:800;letter-spacing:-.02em;margin:2px 30px 2px 0}',
    '.cl-sub{font-size:.92rem;color:#1f8570;font-weight:700;margin:0 0 10px}',
    '.cl-lede{font-size:.9rem;line-height:1.65;color:#4d5c54;margin:0 0 14px;word-break:keep-all}',
    '.cl-lab{display:block;font-size:.82rem;font-weight:700;color:#4d5c54;margin:12px 0 5px}',
    '.cl-in{width:100%;box-sizing:border-box;border:1px solid #dbe6e0;border-radius:11px;padding:11px 12px;font-size:1rem;background:#f8fbf9;color:#16241e}',
    '.cl-in:focus{outline:none;border-color:#1f8570;background:#fff}',
    '.cl-btn{width:100%;box-sizing:border-box;margin-top:14px;border:1px solid #14624f;background:#14624f;color:#fff;border-radius:12px;padding:12px;font-size:1rem;font-weight:700;cursor:pointer}',
    '.cl-btn:disabled{opacity:.5;cursor:default}',
    '.cl-btn.ghost{background:#fff;color:#14624f}',
    '.cl-note{font-size:.78rem;line-height:1.6;color:#7b8a82;margin:12px 0 0;word-break:keep-all}',
    '.cl-msg{font-size:.86rem;line-height:1.6;border-radius:10px;padding:9px 11px;margin:10px 0 0;background:#e7f2ed;color:#14503f}',
    '.cl-msg.warn{background:#fdf0e9;color:#a1441d}',
    '.cl-row{display:flex;gap:8px;align-items:center;justify-content:space-between;margin:2px 0 0}',
    '.cl-badge{display:inline-flex;align-items:center;gap:5px;font-size:.78rem;font-weight:700;color:#14503f;background:#e7f2ed;border-radius:999px;padding:4px 9px}',
    '.cl-badge i{width:7px;height:7px;border-radius:50%;background:#1f8570;display:inline-block}',
    '.cl-acc{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0 0}',
    '.cl-acc div{background:#f2f8f5;border:1px solid #e0ece6;border-radius:12px;padding:10px}',
    '.cl-acc b{display:block;font-size:1.1rem}',
    '.cl-acc span{font-size:.76rem;color:#7b8a82}',
    '.cl-mail{font-size:.9rem;font-weight:700;color:#16241e;margin:0 0 4px}',
    '.cl-spin{display:inline-block;width:14px;height:14px;border:2px solid #cfe3d9;border-top-color:#1f8570;border-radius:50%;animation:clspin .8s linear infinite;vertical-align:-2px;margin-right:6px}',
    '#btn-cloud.cl-on{border-color:#9fd0bd;color:#14624f;background:#e7f2ed}',
    '.cl-chip.cl-on{border-color:#9fd0bd;color:#14503f;background:#e7f2ed}',
    '@keyframes clspin{to{transform:rotate(360deg)}}'
  ].join('');

  function ensureDom() {
    if (document.getElementById('cl-sheet')) return;
    var st = document.createElement('style');
    st.id = 'cl-css'; st.textContent = CSS;
    document.head.appendChild(st);
    var box = document.createElement('div');
    box.id = 'cl-sheet';
    box.innerHTML = '<div class="cl-mask" data-cl="close"></div>' +
      '<section class="cl-card" role="dialog" aria-modal="true" aria-label="서버 보관">' +
      '<button type="button" class="cl-x" data-cl="close" aria-label="닫기">✕</button>' +
      '<div id="cl-body"></div></section>';
    document.body.appendChild(box);
    box.addEventListener('click', onClick);
    box.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        var t = ev.target;
        if (t && t.id === 'cl-email') { ev.preventDefault(); act('send'); }
        else if (t && (t.id === 'cl-pass' || t.id === 'cl-pass2')) { ev.preventDefault(); act(S.mode === 'passAsk' ? 'unlock' : 'start'); }
      }
    });
    /* 머리글의 단추들 — 홈 화면은 서버가 그린 머리를 쓰므로 그 안에도 하나 놓습니다 */
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t !== document) {
        if (t.getAttribute && t.getAttribute('data-cl-open')) { ev.preventDefault(); open(); return; }
        t = t.parentNode;
      }
    }, true);
  }

  function mountChip() {
    var bar = document.querySelector('.srs-top-bt');
    if (!bar) return;
    var chip = bar.querySelector('[data-cl-open]');
    if (!chip) {
      chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'srs-chip-bt cl-chip';
      chip.setAttribute('data-cl-open', '1');
      var anchor = bar.querySelector('.primary') || null;
      if (anchor && anchor.parentNode === bar) bar.insertBefore(chip, anchor);
      else bar.appendChild(chip);
    }
    var on = S.mode === 'on';
    chip.textContent = '☁ ' + (on ? T('on') : T('btn'));
    chip.setAttribute('title', on ? T('on') : T('btn'));
    chip.classList.toggle('cl-on', on);
  }

  function bodyHTML() {
    if (S.mode === 'off') {
      return '<p class="cl-hd">' + esc(T('title')) + '</p>' +
        '<p class="cl-sub">' + esc(T('sub')) + '</p>' +
        '<p class="cl-lede">' + esc(T('lede')) + '</p>' +
        '<label class="cl-lab" for="cl-email">' + esc(T('email')) + '</label>' +
        '<input class="cl-in" id="cl-email" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com">' +
        (S.err ? '<p class="cl-msg warn">' + esc(S.err) + '</p>' : '') +
        '<button type="button" class="cl-btn" data-cl="send"' + (S.busy ? ' disabled' : '') + '>' + esc(T('send')) + '</button>' +
        '<p class="cl-note">' + esc(T('offNote')) + '</p>';
    }
    if (S.mode === 'sent') {
      return '<p class="cl-hd">' + esc(T('title')) + '</p>' +
        '<p class="cl-sub">' + esc(T('sub')) + '</p>' +
        '<p class="cl-msg">' + esc(T('sent')) + '</p>' +
        '<p class="cl-lede" style="margin-top:14px">' + esc(T('email')) + ': <b>' + esc(S.email || '') + '</b></p>' +
        '<button type="button" class="cl-btn ghost" data-cl="send">' + esc(T('resend')) + '</button>' +
        '<p class="cl-note">' + esc(T('offNote')) + '</p>';
    }
    if (S.mode === 'passNew' || S.mode === 'passAsk') {
      var isNew = S.mode === 'passNew';
      return '<p class="cl-hd">' + esc(isNew ? T('passNewT') : T('passAskT')) + '</p>' +
        '<p class="cl-lede">' + esc(isNew ? T('passNewL') : T('passAskL')) + '</p>' +
        '<label class="cl-lab" for="cl-pass">' + esc(T('pass')) + '</label>' +
        '<input class="cl-in" id="cl-pass" type="password" autocomplete="new-password">' +
        (isNew ? '<label class="cl-lab" for="cl-pass2">' + esc(T('pass2')) + '</label>' +
          '<input class="cl-in" id="cl-pass2" type="password" autocomplete="new-password">' : '') +
        (S.err ? '<p class="cl-msg warn">' + esc(S.err) + '</p>' : '') +
        '<button type="button" class="cl-btn" data-cl="' + (isNew ? 'start' : 'unlock') + '">' + esc(isNew ? T('start') : T('unlock')) + '</button>';
    }
    /* on */
    var n = people().length;
    var d = 0;
    try { d = (A.diary().list || []).length; } catch (e) { }
    var last = S.lastAt ? new Date(S.lastAt) : null;
    var lastTxt = last ? (('0' + last.getHours()).slice(-2) + ':' + ('0' + last.getMinutes()).slice(-2)) : '—';
    return '<p class="cl-hd">' + esc(T('title')) + '</p>' +
      '<p class="cl-mail">' + esc(S.user ? S.user.email : '') + '</p>' +
      '<p class="cl-row"><span class="cl-badge"><i></i>' + esc(S.busy ? T('working') : T('on')) + '</span>' +
      '<span class="cl-note" style="margin:0">' + esc(T('last')) + ' ' + esc(lastTxt) + '</span></p>' +
      (S.err ? '<p class="cl-msg warn">' + esc(S.err) + '</p>' : '') +
      (S.note ? '<p class="cl-msg">' + esc(S.note) + '</p>' : '') +
      '<div class="cl-acc"><div><b>' + n + '</b><span>' + esc(T('people')) + '</span></div>' +
      '<div><b>' + d + '</b><span>' + esc(T('diary')) + '</span></div></div>' +
      '<button type="button" class="cl-btn" data-cl="sync"' + (S.busy ? ' disabled' : '') + '>' + esc(T('sync')) + '</button>' +
      '<button type="button" class="cl-btn ghost" data-cl="out">' + esc(T('out')) + '</button>' +
      '<p class="cl-note">' + esc(T('outNote')) + '</p>';
  }

  function paint() {
    ensureDom();
    var b = document.getElementById('cl-body');
    if (!b) return;
    var focused = document.activeElement && document.activeElement.id;
    b.innerHTML = bodyHTML();
    if (focused && document.getElementById(focused)) {
      try { document.getElementById(focused).focus(); } catch (e) { }
    }
    var btn = document.getElementById('btn-cloud');
    if (btn) {
      var on2 = S.mode === 'on';
      btn.innerHTML = '☁<span> ' + esc(on2 ? T('on') : T('btn')) + '</span>';
      btn.setAttribute('aria-label', on2 ? T('on') : T('btn'));
      btn.classList.toggle('cl-on', on2);
    }
    try { mountChip(); } catch (e) { }
  }
  function open() {
    ensureDom();
    var box = document.getElementById('cl-sheet');
    box.classList.add('on');
    if (!S.user) S.mode = S.mode === 'sent' ? 'sent' : 'off';
    paint();
    var e = document.getElementById('cl-email') || document.getElementById('cl-pass');
    if (e) { try { e.focus(); } catch (err) { } }
  }
  function close() {
    var box = document.getElementById('cl-sheet');
    if (box) box.classList.remove('on');
  }

  function onClick(ev) {
    var t = ev.target;
    var a = t && t.closest ? t.closest('[data-cl]') : null;
    if (!a) return;
    ev.preventDefault();
    ev.stopPropagation();
    var k = a.getAttribute('data-cl');
    if (k === 'close') return close();
    act(k);
  }

  function act(k) {
    if (k === 'send') return sendLink();
    if (k === 'start' || k === 'unlock') return startVault(k === 'unlock');
    if (k === 'sync') return syncNow(false);
    if (k === 'out') return signOut();
  }

  /* ── 동작 ─────────────────────────────────────────────────────────── */
  function sendLink() {
    var el = document.getElementById('cl-email');
    var email = String((el && el.value) || S.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      S.err = T('email'); paint(); return;
    }
    S.email = email; S.busy = true; S.err = '';
    paint();
    var back = location.origin + location.pathname;
    request('/auth/v1/otp?redirect_to=' + encodeURIComponent(back), {
      method: 'POST', body: { email: email, create_user: true }
    }).then(function () {
      S.busy = false; S.mode = 'sent'; paint();
    }).catch(function (e) {
      S.busy = false;
      var m = e && e.data && (e.data.msg || e.data.message);
      S.err = (m && /rate|limit/i.test(m)) ? T('fail') : (m || T('fail'));
      paint();
    });
  }

  function startVault(isUnlock) {
    var p1 = document.getElementById('cl-pass');
    var p2 = document.getElementById('cl-pass2');
    var pass = String((p1 && p1.value) || '');
    if (pass.length < 4) { S.err = T('short'); paint(); return; }
    if (!isUnlock && p2 && String(p2.value || '') !== pass) { S.err = T('wrong'); paint(); return; }
    if (isUnlock) {
      S.pass = pass; S.salt = ''; S.key = null; S.keyTag = '';
      S.busy = true; S.err = ''; paint();
      pullAll().then(function (out) {
        S.busy = false;
        if (out.locked) { S.err = T('wrong'); S.pass = ''; paint(); return; }
        /* 서버 기록에서 본 salt 를 이 기기의 salt 로 씁니다(다음 저장도 같은 열쇠). */
        S.salt = S.saltSeen || newSalt();
        vaultSave(S.pass, S.salt);
        var added = A.merge(out) || 0;
        S.mode = 'on';
        pushRoster().then(flushPersonal).then(function () {
          S.lastAt = Date.now(); S.note = added > 0 ? T('merged').replace('{n}', added) : '';
          toast(T('done')); paint();
        });
      }).catch(function () {
        S.busy = false; S.err = T('fail'); paint();
      });
      return;
    }
    S.pass = pass; S.salt = newSalt(); S.key = null; S.keyTag = '';
    vaultSave(S.pass, S.salt);
    S.busy = true; S.err = ''; paint();
    pullAll().then(function (out) {
      var added = A.merge(out) || 0;
      S.mode = 'on'; S.busy = false;
      return pushRoster().then(flushPersonal).then(function () {
        S.lastAt = Date.now();
        S.note = added > 0 ? T('merged').replace('{n}', added) : '';
        toast(T('done')); paint();
      });
    }).catch(function () {
      S.busy = false; S.mode = 'on'; S.err = T('fail'); paint();
    });
  }

  function signOut() {
    var s = sessionGet();
    sessionSet(null);
    vaultClear();
    CIPH = {}; PULLED = false;
    S.mode = 'off'; S.err = ''; S.note = ''; S.busy = false;
    if (s && s.access_token) {
      request('/auth/v1/logout', { method: 'POST', token: s.access_token, prefer: '' }).catch(function () { });
    }
    paint();
    toast(T('offNote'));
  }

  /* ── 로그인 링크로 돌아왔을 때 (#access_token=… · #error=…) ───────── */
  function bootHash() {
    var h = String(location.hash || '');
    if (!h || h.length < 3) return false;
    var q = {};
    h.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i < 0) return;
      q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
    });
    if (!q.access_token && !q.error) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
    if (q.access_token) {
      sessionSet({
        access_token: q.access_token,
        refresh_token: q.refresh_token || '',
        expires_at: nowSec() + (parseInt(q.expires_in, 10) || 3600),
        user: null
      });
      /* 사용자 정보는 서버에서 한 번 확인합니다 */
      request('/auth/v1/user', { token: q.access_token }).then(function (u) {
        var s = sessionGet();
        if (s && u && u.id) { s.user = u; sessionSet(s); }
        afterLogin();
        setTimeout(open, 350);
      }).catch(function () { afterLogin(); S.mode = 'off'; paint(); });
      return true;
    }
    if (q.error) {
      S.err = T('fail');
      setTimeout(function () { open(); }, 300);
      return true;
    }
    return false;
  }

  /* ── 앱에 붙는 문 ─────────────────────────────────────────────────── */
  window.SAJU_CLOUD = {
    isOn: function () { return S.mode === 'on' && !!S.user; },
    userEmail: function () { return S.user ? S.user.email : ''; },
    touch: function (what) {
      if (!S.user) return;
      if (what === 'roster') queue('roster'); else queue('personal');
    },
    removedChart: function (cid) {
      if (!cid || !S.user) return;
      tokenReady().then(function (s2) {
        return request('/rest/v1/saju_charts?id=eq.' + encodeURIComponent(cid), { method: 'DELETE', token: s2.access_token });
      }).catch(function () { });
    },
    open: open,
    refreshLabels: paint,
    boot: function (adapter) {
      A = adapter || {};
      if (!A || !A.roster) return;
      ensureDom();
      var start = bootHash();
      if (!start) {
        var s = sessionGet();
        if (s && s.access_token) {
          S.user = s.user || null;
          S.mode = 'on';
          if (!s.user) {
            /* 저장된 세션에 사용자 정보가 없으면 한 번 받아 옵니다 */
            request('/auth/v1/user', { token: s.access_token }).then(function (u) {
              if (u && u.id) { s.user = u; sessionSet(s); }
              if (vaultLoad()) syncNow(false); else afterLogin();
            }).catch(function () { S.mode = 'off'; paint(); });
          } else if (vaultLoad()) { syncNow(false); }
          else { afterLogin(); }
        }
      }
      paint();
    }
  };
})();
