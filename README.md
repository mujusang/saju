# ☯ 사주명리 (사주도사)

https://mujusang.github.io/saju/

이 저장소에는 **화면(껍데기)만** 있습니다.

- `index.html` — 화면 틀·스타일
- `saju.js` — 화면을 그리고 손짓을 처리하는 코드 (계산 없음)
- `cloud.js` — 서울 서버 보관(이메일 로그인·암호화·동기화)
- `assets/` — 아이콘·물상 그림
- `manifest.webmanifest` · `sw.js` — 홈 화면 앱(PWA)

계산(만세력·조화·격국·용신·대운·세운)과 해설 문안, 자료는 서울 서버
(`POST https://tygoqtirwodclwdnyfaw.supabase.co/functions/v1/chart`)에서
만들어 HTML 로 내려받습니다. 이 저장소에는 산식·자료가 없습니다.

## 기록은 어디에 남나 (46차 · 2026-12-07)

- **로그인하지 않으면** — 지금과 똑같이 쓰는 사람 브라우저(localStorage)에만 남습니다.
  첫 체험은 설치·가입·결제 없이 그대로입니다.
- **이메일로 로그인하면** — 머리글의 `☁ 서버 저장`에서 매직링크로 들어온 뒤
  보관 암호를 정하면, 사람은 `saju_charts`, 일기·대화·보관함은 `saju_personal`
  (서울 리전)에 **앱에서 AES-256-GCM 으로 잠근 암호문으로만** 올라갑니다.
  잠그는 열쇠(보관 암호)는 이 기기 밖으로 나가지 않아 서버도 내용을 읽지 못합니다.
  남의 줄은 서버 RLS(`auth.uid() = owner_id`)가 막습니다.
- 브라우저에는 공개 anon 키만 있습니다. service_role(비밀) 키는 쓰지 않습니다.

## 방문·유입 집계 (50차 · 2026-12-10)

**무엇을 세나** — 날짜(한국 시간)·유입처·사건별 숫자만 셉니다. 생년월일·이름·IP·쿠키는 남기지 않습니다.

| 사건 | 언제 |
|---|---|
| `visit` | 첫 화면이 뜰 때 한 탭에 한 번 |
| `chart_calc` | 사주 명단에 새 사람을 저장했을 때(계산 한 건) |
| `ai_question` | 질문에 답을 받았을 때(서버가 셈) |
| `funnel_click` | 홈 화면 추가·공유 안내를 눌렀을 때 |

집계는 서울 서버(Edge Function `chart` → 표 `usage_daily`)에만 남고, 세는 일이 늦거나 실패해도 화면·계산은 그대로입니다(`stats.js` 는 기다리지 않고 보냅니다).

**유입처는 이렇게 정합니다** — ① 주소의 `utm_source` ② 바로 앞 주소(`document.referrer`)의 사이트 ③ 둘 다 없으면 `direct`.

### 표준 utm_source 이름 (링크를 걸 때 이대로)

| 어디서 걸 때 | 링크 | 유입처 이름 |
|---|---|---|
| 동씨침 처방툴 | `https://saju.gaonnarae.com/?utm_source=dongssi` | `dongssi` |
| 셀프 마케팅 도우미 | `https://saju.gaonnarae.com/?utm_source=marketing` | `marketing` |
| 카페·블로그 글 | `…?utm_source=daum` · `…?utm_source=naver` · `…?utm_source=blog` | `daum` `naver` `blog` |
| 인스타·스레드·유튜브 | `…?utm_source=instagram` · `threads` · `youtube` | 같은 이름 |
| 카톡·문자로 그냥 보낼 때 | 주소 그대로 | `direct` (앞 주소가 없으면) |
| 피클 미니앱 | 미니앱 서버 프록시가 지나감 | `miniapp` (자동) |

이름 규칙은 소문자 영문·숫자·하이픈(`-`)·밑줄(`_`) 32자 이내입니다. 띄어쓰기는 하이픈으로 바뀌고, 그 밖의 글자는 `other` 로 셉니다.

**숫자 보기** — `python3 work/supabase/_build/stats.py` (JSON) · `--txt` (사람이 읽는 글).

© 사주명리 · 본 프로그램 및 간명 결과의 무단 복제·재배포·상업적 이용을 금합니다.
