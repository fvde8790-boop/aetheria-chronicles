# ⚔️ 에테리아 연대기 (Aetheria Chronicles)

**성채의 깃발이 펄럭이고, 속삭임 숲에 안개가 내리며, 화염 용의 봉우리에서 이그니스가 눈을 뜬다.**

중세 판타지 **3D 오픈월드 웹 RPG** — 기사 · 마법사 · 궁수 3클래스, SD(치비) 캐릭터, 거대 화염 드래곤 보스, Google · Discord 로그인 클라우드 세이브.
Node.js + Express + Three.js(r170, 로컬 벤더링) · **100% 무료 스택** (Render Free Web Service).

🌐 라이브: <https://etria.onrender.com> (Render 무료 플랜 — 15분 미사용 시 슬립, 첫 접속에 ~30초 콜드 스타트)

---

## ✨ 무엇이 들어 있나

### 5개 연결 바이옴 오픈월드 (하나의 연속 지형, `heightAt(x,z)` 물리·렌더 공용)
| 바이옴 | 내용 |
|---|---|
| 🏘️ **여명 마을** (스폰 안전 구역) | 자갈 광장, 움직이는 석조 분수, 여관 `여명의 멧돼지`, 대장장이 용광로·모루·무기 거치대, 모험자 길드 회관, 노점 2곳, 가로등·벤치·울타리·간판 |
| 🏰 **에테리아 성채** (북쪽) | 성벽·여장(merlon), 모서리 탑 4개 + 원뿔 지붕, 성문 초소 2개 + 아치 + 도개교 + 사슬, 본성(Keep)과 첨탑, 안뜰 화로 4개, 펄럭이는 붉은/푸른 현수막 |
| 🌲 **속삭임 숲** (동·서) | 215그루 참나무·소나무(InstancedMesh), 빛나는 버섯, 반딧불, 흐르는 개울, 외나무다리, 고인돌 원 |
| 🏛️ **고대 폐허** (남서) | 부서진 열주랑 12기둥 + 아치, 룬 오벨리스크(회전 룬 링), 발광 수정, 보물 상자 3개, 신비한 안개빛 |
| 🔥 **화염 용의 봉우리** (북서) | 흑요석 가시 바위, 용암 웅덩이·균열, 탄 숲, 룬 화로 기둥 8개가 둘러싼 **보스 아레나** |

### SD(치비) 다관절 3D 캐릭터 — 큰 머리 · 작은 몸 (~2.4등신)
- **기사** 🛡️ 철벽의 수호자 — 열린 바이저 투구·뭉게뭉게 붉은 깃털·푸른 연꽃 방패·묵직한 성검·펄럭이는 망토
- **마법사** 🔮 별빛의 현자 — 끝이 꺾인 사파이어 마법사 모자·수정 지팡이·어깨 망토
- **궁수** 🏹 바람의 사냥꾼 — 얼굴을 감싸는 초록 두건·화살통·곡선 장궁
- 큰 반짝이는 눈 + 흰 캐치라이트, 은은한 볼 터치, 미소 — **모든 캐릭터·NPC·고블린·해골이 같은 빌더(`public/js/chibi.js`) 공유**
- 유휴 호흡 · 달리기 사이클 · 3연타 콤보 · 시전 · 활시위 · 회피 구르기 · 피격 플래시 · 점프 · 쓰러짐

### 몬스터 & 보스
- **초원 슬라임** (투명 젤리 + 속발광 코어), **고블린 정찰병**, **해골 기사**(해골 얼굴·발광 눈구멍·녹슨 검·둥근 방패), **스톤 골렘**(룬 발광 바위, 내려찍기 텔레그래프)
- 🔥 **거대 화염 드래곤 `이그니스`** — 박쥐형 날개(관절 + 막), 뿔·이빨·발광 아가리·가시 꼬리·발톱 4족, **2페이즈**(체력 50% 이하 격노: 붉은 오라, 화염 브레스 좌우 쓸기, 유성 낙하 예고 원)

### 전투 & RPG 시스템
- 3인칭 오비트 카메라(포인터 락 + 드래그 폴백 + 모바일 터치), WASD 이동, Space 점프, Shift/Ctrl 회피(무적 프레임), LMB 3연타 콤보, RMB 방어, `1~4` 스킬(클래스별 4종), Q/E 물약, F 상호작용, Tab 락온
- 클래스별 스킬 12종: 기사(강타·방패 돌진·회전 베기·성스러운 수호) / 마법사(화염구·서리 폭발·번개 강타·마나 보호막) / 궁수(관통 화살·부채꼴 사격·도약 사격·폭풍 화살)
- 투사체(화살·마법탄·화염구, 관통·폭발·연속 충돌 판정), 적 지상 텔레그래프, 데미지/치명타 플로팅 숫자, 히트스톱, 화면 흔들림
- **장비·인벤토리·상점**: 무기/방어구/장신구 슬롯, 5등급(일반·고급·희귀·영웅·전설), 드롭(발광 오브 자동 획득), 대장장이(구매·판매·+5 강화)·잡화 상인
- **퀘스트**: 메인 4단계(`여명의 부름 → 숲의 위협 → 고대 유적의 각인 → 화염의 주인 이그니스`) + 반복 곁가지 3종, NPC 머리 위 `!`/`?` 마커, HUD 트래커, 배너
- **월드 맵 & 웨이포인트**: 양피지풍 Canvas 지도(플레이어·NPC·몬스터·보스·상자·웨이포인트), 발견한 웨이포인트 클릭 순간이동
- **오디오**: Web Audio 100% 절차 생성 — 바이옴·밤·보스별 하프 아르페지오/패드/바람, 검·화염구·번개·활·코인·레벨업·드래곤 포효 등 SFX
- **설정(Esc)**: 그래픽 프리셋(낮음/보통/높음/울트라)·그림자·해상도 스케일·가시거리·FPS 표시·목표 프레임 / 마스터·BGM·SFX·음소거 / 마우스 감도·Y축 반전·FOV·**전체 키 리바인딩(18키)** / Google·Discord 로그인·로그아웃·수동 저장·세이브 내보내기/불러오기(JSON)·캐릭터 변경·새 게임
- **모바일**: 가상 조이스틱, 터치 시점, 공격·회피·점프·스킬·상호작용 버튼, 반응형 HUD

### 계정 · 저장
- **Google 로그인**: Google Identity Services ID 토큰을 서버에서 `google-auth-library`로 검증 → HMAC-SHA256 서명 HttpOnly 세션 쿠키(30일). `GOOGLE_CLIENT_ID` 미설정 시 버튼이 미설정 안내를 띄우고 게스트 모드로 플레이(로컬 저장).
- **Discord 로그인**: Discord OAuth2 Authorization Code + CSRF `state`(서명 HttpOnly 쿠키, 10분) → `https://discord.com/api/oauth2/token` 교환 → `users/@me` 프로필(`global_name || username`, CDN 아바타) → Google과 **같은 세션 쿠키·같은 세이브 저장소** 사용 (`discord:<id>`). `DISCORD_CLIENT_ID`/`DISCORD_CLIENT_SECRET` 미설정 시 버튼이 미설정 안내를 띄움 ([DISCORD_LOGIN_SETUP.md](DISCORD_LOGIN_SETUP.md)).
- **로그인 상태 표시**: 타이틀 계정 줄과 설정 → 계정·세이브 탭에 아바타 + 제공자 배지(`Google` / `Discord`) + 이름/이메일. `?auth=discord_ok` / `?auth_error=...` 로 돌아오면 토스트로 알리고 주소창을 정리.
- **세이브 API**: `GET/POST /api/save` (레벨·경험치·골드·클래스·인벤토리·장착·퀘스트·웨이포인트·상자·보스·설정·위치) — Google·Discord 세션 공용
- **리더보드**: `GET /api/leaderboard?sort=level|boss|speed|gold`
- **저장소 자동 선택**: Upstash Redis REST → Postgres(`DATABASE_URL`) → 로컬 JSON(`data/store.json`)
- 상태: `GET /healthz`, `GET /api/config` (`googleLoginEnabled`, `discordLoginEnabled`)

---

## 🚀 로컬 실행

```bash
npm install
npm start          # http://localhost:3000
npm test           # 서버 API 테스트 (tests/server.test.js)
```

환경 변수(모두 선택):
| 변수 | 설명 |
|---|---|
| `GOOGLE_CLIENT_ID` | Google OAuth 웹 클라이언트 ID — 넣으면 Google 로그인 활성화 ([GOOGLE_LOGIN_SETUP.md](GOOGLE_LOGIN_SETUP.md)) |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Discord Developer Portal OAuth2 앱의 Client ID·Secret — 둘 다 넣으면 Discord 로그인 활성화 ([DISCORD_LOGIN_SETUP.md](DISCORD_LOGIN_SETUP.md)) |
| `DISCORD_REDIRECT_URI` | *(선택)* Discord Redirect URI. 미설정 시 `PUBLIC_URL` 또는 요청 호스트 기준으로 자동 계산 (`https://etria.onrender.com/api/auth/discord/callback`) |
| `PUBLIC_URL` | *(선택)* 외부 공개 주소(예: `https://etria.onrender.com`) — Discord 콜백 주소 계산에 사용 |
| `SESSION_SECRET` | 세션·OAuth state 쿠키 서명 키 (미설정 시 랜덤 — 재배포 시 로그인 풀림) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis 영구 저장 |
| `DATABASE_URL` | Postgres 영구 저장 |

## ☁️ Render 무료 배포
1. GitHub `fvde8790-boop/aetheria-chronicles` 푸시
2. Render → **New → Blueprint** (또는 **New → Web Service**) → 저장소 선택
3. Runtime **Node**, Plan **Free**, Build `npm install`, Start `npm start`, Health Check `/healthz`
4. (선택) Environment에 `GOOGLE_CLIENT_ID`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `SESSION_SECRET`, Upstash 값 추가 → Auto-Deploy

## 🧪 검증
- `node tests/server.test.js` — 서버 API **24/24** (Google 미설정 503·세션 세이브/리더보드/로그아웃 + Discord authorize 리다이렉트·프록시 https·CSRF state 불일치/누락/위조/만료 거부·콜백 성공(모킹 교환/프로필)→공용 세션 세이브 저장/불러오기/리더보드·오류 처리)
- `LD_LIBRARY_PATH=... node tests/e2e.js` — 헤드리스 Chromium E2E **43/43** (직업 선택·이동·점프·회피·락온·전투·스킬 12종·물약·레벨업·인벤토리/판매·상점·NPC 대화·메인/사이드 퀘스트·오벨리스크·상자·웨이포인트·지도 이동·보스 2페이즈·격파·설정·키 리바인딩·품질 프리셋·Google/Discord 로그인 버튼·제공자 배지·계정 탭·`?auth_error`/`?auth` 쿼리 처리·명예의 전당·저장/새로고침 이어하기·사망/부활·모바일 390×844 레이아웃·콘솔 오류 0)
- `node tests/tour.js`, `node tests/shots.js`, `node tests/cute.js` — 바이옴·캐릭터·전투·모달 스크린샷 투어

## 📁 구조
```
server.js                 Express 서버 (정적 · Google/Discord 인증 · 세이브 · 리더보드 · 저장 어댑터)
public/index.html         화면 골격 (로딩·타이틀·직업선택·HUD·모달·모바일)
public/css/style.css      판타지 다크+골드 UI
public/js/data.js         클래스·스킬·아이템·몬스터·퀘스트·NPC·스폰·월드 좌표
public/js/textures.js     프로시저럴 PBR CanvasTexture (돌·벽돌·잔디·나무·기와·용암·룬·현수막)
public/js/structures.js   여명 마을 · 성채 · 숲 · 폐허 · 봉우리 구조물 빌더
public/js/world.js        지형(heightAt)·바이옴 알베도 맵·하늘·낮/밤·파티클·조명
public/js/chibi.js        SD(치비) 캐릭터 빌더 (3직업·NPC·고블린·해골)
public/js/models.js       리그 애니메이션 · 슬라임/골렘/드래곤 모델
public/js/game.js         플레이어·전투·스킬·AI·보스·퀘스트·아이템·카메라
public/js/ui.js           HUD·모달·지도·설정·상점·리더보드
public/js/audio.js        Web Audio 절차적 사운드
public/js/main.js         부트스트랩·입력·루프·Google 로그인·세이브
public/assets/logo.png   타이틀 문장 · 파비콘 · OG 이미지
public/vendor/three/      Three.js r170 로컬 번들 (CDN 의존 없음)
tests/                    server.test.js · e2e.js · tour.js · shots.js · cute.js · smoke.js
GOOGLE_LOGIN_SETUP.md     Google 로그인 켜는 법
DISCORD_LOGIN_SETUP.md    Discord 로그인 켜는 법
```

## ⚠️ 알려진 한계
- Render 무료 플랜: 15분 미사용 시 슬립(첫 접속 ~30초), 로컬 JSON 저장은 재배포 시 초기화될 수 있음 → Upstash/Postgres 연결 시 영구 보존.
- Google 로그인은 `GOOGLE_CLIENT_ID`, Discord 로그인은 `DISCORD_CLIENT_ID`+`DISCORD_CLIENT_SECRET`을 설정해야 활성화됩니다. 미설정 시에도 버튼이 미설정 안내를 띄우고 게스트(로컬 저장)로 모든 기능을 플레이할 수 있습니다.
- 소프트웨어 WebGL(헤드리스 테스트)에서는 프레임이 매우 낮습니다. 실제 GPU 기기에서는 부드럽게 동작합니다.
