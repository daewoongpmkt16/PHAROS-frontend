# pharos-cn-frontend — PHAROS-CN 대시보드·관리자 화면

Supabase에 쌓인 중국 임상·허가정보를 보여주는 **정적 HTML + 순수 JavaScript** 화면입니다.
Node.js·npm·빌드 도구를 쓰지 않고, 외부 CDN·글꼴도 불러오지 않습니다.

| 저장소 | 내용 |
| --- | --- |
| [pharos-cn-backend](../pharos-cn-backend) | DB SQL, 수집기, 수집 워크플로, 전체 진행 단계 |
| **pharos-cn-frontend** (이 저장소) | 대시보드·관리자 화면 |

- 테스트 주소: `https://pharos-lab.github.io/pharos-cn-frontend/` (GitHub Pages)
- 운영 배포처: 추후 결정 (비공개 전환 시 다른 배포처로 이전)

---

## 1. 구조

```
pharos-cn-frontend/
├─ README.md
├─ .nojekyll                  ← GitHub Pages가 파일을 가공하지 않도록 (빈 파일)
├─ login.html                 ← 로그인 (회원가입 없음)
├─ index.html                 ← 1. 오늘의 신규·변경 정보
├─ records.html               ← 2. 중국 임상·허가정보 (탭·검색·기간·정렬·CSV, 조건이 주소에 남음)
├─ phase.html                 ← 3. 개발 단계별 현황
├─ watch.html                 ← 4. 관심 품목 추적
├─ alerts.html                ← 5. 알림 이력
├─ kr.html                    ← 6. 국내 미보유 후보 비교 (다음 단계 안내)
├─ status.html                ← 7. 수집·검증 현황
├─ admin/
│  └─ users.html              ← 관리: 사용자 권한 (admin만)
├─ assets/
│  ├─ css/app.css
│  └─ js/
│     ├─ config.js            ← SUPABASE_URL, anon 키 (공개돼도 되는 값만)
│     ├─ api.js               ← 조회·저장 함수 (실데이터 / 데모 샘플)
│     ├─ core.js              ← 로그인·권한 확인, 상단·메뉴, 공통 표·상세 창·CSV
│     ├─ demo-data.js         ← 샘플 데이터 (config.js가 비어 있을 때만 사용)
│     └─ pages/               ← 화면별 JS (HTML 1개 = JS 1개)
└─ vendor/
   ├─ supabase.js             ← supabase-js 2.45.4 UMD, 버전 고정 사본
   └─ supabase.LICENSE        ← MIT
```

`vendor/supabase.js` SHA-256: `8596965fe918e656600a1b568d3a168f5c0d3d22a600886bb6f44a6555db01e7`
(npm `@supabase/supabase-js@2.45.4`의 `dist/umd/supabase.js`. 올릴 때는 같은 방법으로 받아 교체하고 이 값을 갱신)

---

## 2. 설정

1. `assets/js/config.js`에 Supabase **Project URL**과 **anon 키**를 넣고 커밋합니다.
   - anon 키는 브라우저에 노출되는 공개용 키입니다. 데이터는 로그인 + RLS로 보호됩니다.
   - **service_role 키는 절대 넣지 않습니다.**
   - 두 값이 비어 있으면 샘플 데이터(데모 모드)로 화면만 보여줍니다. 실데이터 화면에서도 주소 끝에 `?demo=1`을 붙이면 샘플로 볼 수 있습니다(로그아웃하면 해제).
2. Settings → Pages → Source: **Deploy from a branch** → Branch `main`, 폴더 `/ (root)` → Save
3. 1~2분 뒤 Pages 주소 접속 → 로그인 화면 확인
4. Supabase → Authentication → URL Configuration에 Pages 주소가 등록돼 있는지 확인 (backend README 1단계)

빌드가 없어서 별도 워크플로 없이 `main`에 push하면 바로 반영됩니다.

### GitHub 무료 플랜에서 공개 범위
- 무료 플랜의 Pages는 **공개 저장소에서만** 쓸 수 있습니다. 그래서 테스트 기간에는 이 저장소만 공개합니다.
- 이 저장소에는 화면 코드와 anon 키만 있고, 수집 데이터는 없습니다. 데이터는 로그인 + 권한(viewer/admin)이 있어야 보입니다.
- Pages 주소는 저장소 공개 여부와 관계없이 인터넷에서 열립니다. 로그인 화면까지만 보이고 데이터는 보이지 않습니다.

---

## 3. 화면 작성 규칙

- 경로는 **상대경로**만 씁니다(Pages 주소가 `/pharos-cn-frontend/` 하위). `admin/` 화면은 `<body data-base="../">`.
- 모든 HTML `<head>`에 CSP를 넣습니다(Pages는 응답 헤더를 지정할 수 없음).
  ```
  default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:;
  connect-src 'self' https://*.supabase.co wss://*.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'
  ```
  운영 전환 시 `*.supabase.co`를 실제 프로젝트 주소로 좁힙니다.
- 인라인 `<script>`·`onclick`·`style="…"`를 쓰지 않습니다. 이벤트는 화면별 JS에서 연결하고, 막대 너비 등은 `data-w` + JS로 지정합니다.
- 모든 화면은 `core.js`의 `UI.boot()`가 로그인·권한을 먼저 확인합니다. 로그인이 없으면 `login.html`로, 권한이 없으면 안내만 보여줍니다.
- `admin/` 화면은 `is_admin`을 확인하지만, **실제 차단은 DB의 RLS·함수**가 합니다. 화면 숨김은 편의일 뿐입니다.
- 수집 데이터는 반드시 `UI.esc()`를 거쳐 화면에 넣습니다. CSV는 엑셀 수식 실행을 막도록 `= + - @` 시작 값 앞에 `'`를 붙입니다.
- JS·CSS를 고치면 HTML의 `?v=YYYYMMDD`를 바꿉니다(Pages 캐시 약 10분).

## 4. 화면과 데이터

| 화면 | 사용하는 DB 객체 |
| --- | --- |
| 1. 오늘의 신규·변경 | `v_records`, `v_changes`, `dash_day_counts()`, `v_source_status` |
| 2. 중국 임상·허가정보 | `v_records`, `v_changes`(상세 창 이력) |
| 3. 개발 단계별 현황 | `dash_phase()`, `v_records` |
| 4. 관심 품목 추적 | `watchlist`, `v_records` |
| 5. 알림 이력 | `v_changes` |
| 7. 수집·검증 현황 | `v_source_status`, `v_fill_rates`, `collection_runs` |
| 관리 > 사용자 권한 | `admin_list_users()`, `admin_set_role()` |

## 5. 로컬 실행

```bash
git clone https://github.com/pharos-lab/pharos-cn-frontend.git
cd pharos-cn-frontend
python -m http.server 8080        # http://localhost:8080/login.html
```
`file://`로 직접 열지 말고 위처럼 로컬 서버로 엽니다.

## 6. 비공개로 바꿀 때
무료 플랜은 비공개 저장소에서 Pages를 쓸 수 없습니다. 비공개 전환 전에 새 배포처(사내 웹서버, Cloudflare Pages 등)를 연결하고, Supabase의 Site URL·Redirect URL을 새 주소로 바꿉니다. 화면은 정적 파일이라 폴더째 옮기면 됩니다.
