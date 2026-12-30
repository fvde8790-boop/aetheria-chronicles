# 🎮 Discord 로그인 설정 가이드 (무료)

에테리아 연대기는 **Discord OAuth2 (Authorization Code + CSRF state)** 로도 로그인할 수 있습니다. Google 로그인과 나란히 동작하며, 로그인 후에는 **똑같은 HttpOnly 서명 세션 쿠키(30일)** 와 **똑같은 클라우드 세이브 저장소**를 사용합니다.

| 항목 | 값 |
|---|---|
| 제공자 | `discord` |
| 계정 키 | `discord:<Discord 사용자 ID>` (저장 키 `user:discord:<id>`, `save:discord:<id>`) |
| 표시 이름 | `global_name` → 없으면 `username` (최대 24자) |
| 아바타 | `https://cdn.discordapp.com/avatars/<id>/<avatar>.(png/gif)?size=128` (기본 아바타면 `embed/avatars/<n>.png`) |
| 요청 스코프 | `identify email` |
| Redirect URI | `https://etria.onrender.com/api/auth/discord/callback` |
| 콜백 성공 후 이동 | `/?auth=discord_ok` (앱이 토스트를 띄우고 주소창을 정리) |

> `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET`이 없어도 게임은 그대로 동작합니다. 타이틀·설정의 **Discord로 로그인** 버튼을 누르면 "Discord 로그인 키(DISCORD_CLIENT_ID/SECRET) 설정 대기 중 — 게스트 모드로 자동 저장돼요." 안내가 나오고, 게스트 모드(이 기기 `localStorage` 자동 저장)로 플레이할 수 있습니다.

---

## 1. Discord Developer Portal에서 앱 만들기 (무료)

1. <https://discord.com/developers/applications> 접속 → Discord 계정으로 로그인
2. **New Application** → 이름 입력(예: `에테리아 연대기`) → 동의 → **Create**
3. 왼쪽 **OAuth2** 메뉴 (또는 **General Information**에서도 Client ID 확인 가능)
   - **CLIENT ID** 복사 → Render의 `DISCORD_CLIENT_ID`
   - **CLIENT SECRET** → **Reset Secret** → **Copy** (한 번만 보여줍니다) → Render의 `DISCORD_CLIENT_SECRET`
     - ⚠️ Client Secret은 절대 코드·깃허브·채팅에 남기지 마세요. Render Environment에만 넣습니다.
   - **REDIRECTS** → **Add Redirect**:
     - `https://etria.onrender.com/api/auth/discord/callback` (라이브)
     - `http://localhost:3000/api/auth/discord/callback` (로컬 테스트용 — 필요할 때만)
   - **Save Changes**
4. **OAuth2 URL Generator**로 확인만 해보고 싶다면: 스코프 `identify`, `email` 체크 → 생성된 URL의 `client_id`·`redirect_uri`·`scope`가 서버가 만드는 주소와 같은지 비교해 보세요. 봇/권한(Permissions)은 필요 없습니다.

> Discord 앱은 봇을 추가하거나 서버에 초대할 필요가 없습니다. OAuth2 로그인만 쓰는 "앱" 하나면 충분하고 무료입니다.

## 2. Render 환경 변수에 넣기

Render 대시보드 → `etria` 서비스 → **Environment**:

| Key | Value |
|---|---|
| `DISCORD_CLIENT_ID` | Developer Portal의 CLIENT ID (숫자 문자열) |
| `DISCORD_CLIENT_SECRET` | Developer Portal의 CLIENT SECRET |
| `SESSION_SECRET` | 길고 무작위인 고정 문자열 (Google·Discord 세션/state 쿠키 서명 공용). 미설정 시 서버가 랜덤 생성하지만 재배포 때마다 로그인이 풀립니다. |
| `DISCORD_REDIRECT_URI` | *(선택)* 비워두면 요청 호스트 기준으로 자동 계산 (`https://etria.onrender.com/api/auth/discord/callback`). 커스텀 도메인을 쓸 때만 지정 |
| `PUBLIC_URL` | *(선택)* 예: `https://etria.onrender.com` — 있으면 `DISCORD_REDIRECT_URI` 대신 이 주소로 콜백을 만듭니다 |

저장하면 자동 재배포 → `/api/config`가 `{"discordLoginEnabled":true,...}`로 바뀌고, 타이틀과 **설정(Esc) → 👤 계정 · 세이브** 탭의 **Discord로 로그인** 버튼이 실제 Discord 인증 화면으로 연결됩니다.

> Google 로그인도 함께 쓰려면 같은 Environment에 `GOOGLE_CLIENT_ID`(+ `SESSION_SECRET`)를 넣으면 됩니다 → [GOOGLE_LOGIN_SETUP.md](GOOGLE_LOGIN_SETUP.md)

### Redirect URI는 어떻게 정해지나요?
1. `DISCORD_REDIRECT_URI`가 있으면 그 값
2. 없고 `PUBLIC_URL`이 있으면 `${PUBLIC_URL}/api/auth/discord/callback`
3. 둘 다 없으면 `${req.protocol}://${req.get('host')}/api/auth/discord/callback`
   - 서버는 `trust proxy` 를 켜 두어 Render 리버스 프록시 뒤에서도 `X-Forwarded-Proto: https` 를 읽어 `https://...` 로 만듭니다.

**Discord Developer Portal의 REDIRECTS에 등록한 주소와 글자 하나까지 같아야** 합니다(스킴·호스트·경로·끝 슬래시 없음).

## 3. 로컬에서 켜 보기

```bash
# Discord Portal REDIRECTS에 http://localhost:3000/api/auth/discord/callback 도 추가해 두세요
DISCORD_CLIENT_ID=123456789012345678 \
DISCORD_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
SESSION_SECRET=dev-secret \
DISCORD_REDIRECT_URI=http://localhost:3000/api/auth/discord/callback \
npm start
# → http://localhost:3000  → "Discord로 로그인"
```

## 4. 동작 흐름 (보안)

1. `GET /api/auth/discord`
   - 무작위 CSRF `state`(24바이트)를 만들어 **서명된 HttpOnly 쿠키** `aeth_oauth_state`(`Path=/api/auth/discord; SameSite=Lax; Max-Age=600`, HTTPS면 `Secure`)에 담습니다.
   - `https://discord.com/oauth2/authorize?client_id=...&redirect_uri=...&response_type=code&scope=identify%20email&state=...` 로 302 리다이렉트.
   - 설정이 없으면 `/?auth_error=discord_not_configured` 로 리다이렉트(JSON 요청엔 503 JSON).
2. Discord 동의 화면 → 동의하면 `GET /api/auth/discord/callback?code=...&state=...` 로 돌아옵니다.
   - `state` 쿠키가 서명·만료(10분) 검증을 통과하고 쿼리 `state`와 일치하지 않으면 **즉시 거부**(`/?auth_error=discord_state_mismatch`) — Discord API를 호출하지 않습니다.
   - 일치하면 `code`를 `https://discord.com/api/oauth2/token`에서 `access_token`으로 교환 → `https://discord.com/api/users/@me`로 프로필 조회.
   - `user:discord:<id>` 를 저장하고, Google과 **같은 서명 세션 쿠키(`aeth_sid`, 30일, HttpOnly, SameSite=Lax)** 를 발급한 뒤 `/?auth=discord_ok` 로 리다이렉트. 사용한 state 쿠키는 즉시 삭제(Max-Age=0).
3. 이후 `GET/POST /api/save`, `GET /api/leaderboard`, `GET /api/auth/me`, `POST /api/auth/logout` 은 Google 세션과 완전히 동일하게 동작합니다.

## 5. 동작 확인 체크리스트

- [ ] `GET /api/config` → `"discordLoginEnabled": true`
- [ ] `GET /healthz` → `"discordLogin": true`
- [ ] 타이틀에 보라색 **Discord로 로그인** 버튼(#5865F2 + 컨트롤러 마크)이 Google 버튼 아래에 표시
- [ ] 클릭 → Discord 동의 화면 → 승인 → `/?auth=discord_ok` → 타이틀에 "Discord 로그인 완료! 환영합니다, ○○님" 토스트, 주소창은 깨끗하게 `/`
- [ ] 타이틀 계정 줄·설정 계정 탭에 아바타 + **Discord** 배지 + 이름 표시
- [ ] 게임 진행 → 20초 자동 저장 또는 설정 → "지금 저장" → `GET /api/save` 가 세이브 반환, 🏆 명예의 전당에 내 기록 표시
- [ ] 설정 → 계정 → "🚪 Discord 로그아웃" → 게스트 상태로 돌아감

## 6. 문제 해결

| 증상 (`?auth_error=` 값) | 원인 · 해결 |
|---|---|
| `discord_not_configured` | Render Environment에 `DISCORD_CLIENT_ID`·`DISCORD_CLIENT_SECRET`이 둘 다 있는지 확인 후 재배포 |
| Discord 화면에 `Invalid OAuth2 redirect_uri` | Developer Portal **OAuth2 → REDIRECTS** 에 콜백 주소가 그대로 등록돼 있는지 확인 (스킴 `https`, 끝 슬래시 없음). 서버가 쓰는 주소는 `/api/config`나 authorize URL의 `redirect_uri`로 확인 |
| `discord_state_mismatch` | 로그인 도중 `SESSION_SECRET`이 바뀌었거나(재배포), 쿠키가 차단됐거나, 10분이 지났거나, 다른 탭에서 시작한 로그인 링크를 열었을 때. 다시 **Discord로 로그인**을 누르세요 |
| `discord_denied` | Discord 동의 화면에서 **Cancel(취소)** 를 누른 경우. 다시 시도하면 됩니다 |
| `discord_failed` | code 교환/프로필 조회 실패. Client Secret이 맞는지, Redirect URI가 일치하는지 확인하세요 (서버 로그 `[auth/discord] 로그인 실패: ...`) |
| 이메일이 비어 있음 | Discord 계정 이메일이 인증돼 있지 않거나 `email` 스코프가 빠진 경우. 로그인 자체는 정상 동작하며, 화면엔 이름+Discord 배지만 표시됩니다 |
| 재배포 후 로그인 풀림 | `SESSION_SECRET` 고정값을 넣으세요 (state 쿠키와 세션 쿠키 모두 이 키로 서명) |
