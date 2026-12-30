# 🔑 Google 로그인 설정 가이드 (무료)

에테리아 연대기는 **Google Identity Services (GIS)** 로 로그인합니다. 서버는 Google이 발급한 ID 토큰(JWT)을 `google-auth-library`로 검증하고, 성공하면 HttpOnly 서명 세션 쿠키(30일)를 발급합니다. 비밀번호는 어디에도 저장되지 않습니다.

> `GOOGLE_CLIENT_ID`가 없어도 게임은 그대로 동작합니다 — 타이틀에서 **게스트로 모험 시작**을 누르면 이 기기(`localStorage`)에 자동 저장됩니다.
>
> 🎮 **Discord 로그인**도 나란히 지원합니다 → [DISCORD_LOGIN_SETUP.md](DISCORD_LOGIN_SETUP.md). 두 로그인은 같은 세션 쿠키(`SESSION_SECRET`)와 같은 세이브 저장소를 씁니다.

## 1. Google Cloud 프로젝트 만들기 (무료)
1. <https://console.cloud.google.com/> 접속 → 상단 프로젝트 선택 → **새 프로젝트** (예: `aetheria-chronicles`)
2. **API 및 서비스 → OAuth 동의 화면**
   - User Type: **외부(External)** → 만들기
   - 앱 이름: `에테리아 연대기`, 사용자 지원 이메일: 본인 이메일, 개발자 연락처: 본인 이메일
   - **범위(Scopes)**: `openid`, `email`, `profile` (기본값 그대로)
   - **테스트 사용자**: 본인 Google 계정(그리고 친구 계정)을 추가 — 게시 상태가 "테스트"인 동안에는 테스트 사용자만 로그인할 수 있습니다. (또는 **앱 게시**로 전환하면 누구나 로그인 가능)
3. **API 및 서비스 → 사용자 인증 정보 → 사용자 인증 정보 만들기 → OAuth 클라이언트 ID**
   - 애플리케이션 유형: **웹 애플리케이션**
   - 이름: `Aetheria Web`
   - **승인된 자바스크립트 출처**:
     - `http://localhost:3000` (로컬 테스트용)
     - `https://etria.onrender.com` (라이브)
   - **승인된 리디렉션 URI**: 필요 없음 (GIS ID 토큰 방식은 리디렉션이 없습니다)
   - 만들기 → 표시되는 **클라이언트 ID** (`....apps.googleusercontent.com`) 복사

## 2. Render 환경 변수에 넣기
Render 대시보드 → `aetheria-chronicles` 서비스 → **Environment**:
| Key | Value |
|---|---|
| `GOOGLE_CLIENT_ID` | 복사한 클라이언트 ID (`....apps.googleusercontent.com`) |
| `SESSION_SECRET` | 길고 무작위인 문자열 (예: 32바이트 랜덤). 미설정 시 서버가 랜덤 생성하지만 재배포 때마다 로그인이 풀립니다. |

저장하면 자동 재배포 → `/api/config`가 `{"googleLoginEnabled":true,...}`로 바뀌고, 타이틀 화면에 Google 공식 로그인 버튼이 나타납니다.

## 3. 로컬에서 켜 보기
```bash
GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com SESSION_SECRET=dev-secret npm start
# http://localhost:3000  (승인된 출처에 http://localhost:3000 포함 필요)
```

## 4. 동작 확인 체크리스트
- [ ] `GET /api/config` → `"googleLoginEnabled": true`
- [ ] 타이틀에 "Google로 로그인" 공식 버튼 표시 → 내 Google 계정 선택
- [ ] 우상단 계정 상태에 `✅ 이름 (이메일)` 표시
- [ ] 설정(Esc) → **계정·세이브** 탭에 Google 로그아웃 버튼 표시
- [ ] 게임 진행 후 20초 대기(자동 저장) 또는 "지금 저장" → `GET /api/save`가 세이브 반환
- [ ] 🏆 명예의 전당에서 내 기록 확인

## 5. 영구 저장(선택, 무료)
Render 무료 플랜의 로컬 JSON은 재배포·슬립 시 초기화될 수 있습니다. 영구 보관하려면:
- **Upstash Redis (무료)**: <https://console.upstash.com/> → Redis 생성 → REST URL/TOKEN을 Render 환경 변수 `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`에 추가
- 또는 **Neon/Postgres (무료)**: 연결 문자열을 `DATABASE_URL`에 추가 (서버가 `aetheria_kv` 테이블을 자동 생성)

`/healthz`의 `store` 값이 `redis` 또는 `postgres`이면 영구 저장이 켜진 것입니다.

## 문제 해결
- **버튼이 안 보임**: 승인된 자바스크립트 출처에 현재 도메인(스킴·포트 포함)이 정확히 등록됐는지 확인. `https://` 도메인은 `https://`로 등록.
- **`invalid_client` / 401**: `GOOGLE_CLIENT_ID`가 클라이언트 ID와 정확히 일치하는지(공백 없이) 확인.
- **`access_blocked`**: OAuth 동의 화면이 "테스트" 상태면 해당 Google 계정을 테스트 사용자에 추가하거나 앱을 게시하세요.
- **재배포 후 로그인 풀림**: `SESSION_SECRET`이 설정되지 않아 생기는 현상입니다. 고정값을 넣으세요.
