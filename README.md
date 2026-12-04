# SSHR Lunch — 상생협력 점심 도우미

점심 메뉴 뽑기부터 모임 초대, 참석·메뉴 현황판, 지역 식당 찾기까지 한 화면에서 쓰는 모바일 우선 PWA입니다.
빌드 도구 없이 정적 파일만으로 동작하고, GitHub Pages에 그대로 올릴 수 있습니다.

## 화면

| 탭 | 하는 일 |
| --- | --- |
| **뽑기** | 6개 분류·13개 기분 태그로 점심 메뉴 추천, 제외하고 다시 뽑기, 오늘 먹은 메뉴 기록, 메뉴 추가·숨김 |
| **모임방** | 모임 만들기(날짜·시간·지역·식당·메뉴 후보·멤버), 초대 문구 복사, 참석/불참/미응답 현황판, 내 응답 제출 |
| **멤버·그룹** | 자주 먹는 동료 추가(이름·팀), ★ 즐겨찾기, 그룹 만들기, 1탭으로 오늘 모임에 넣기 |
| **식당** | 시/도·시군구·검색어로 식당 찾기, 공공데이터 연동(선택), 예시·직접 추가 식당, 네이버/카카오/구글 지도 링크 |
| **설정** | 공공데이터 인증키, Supabase URL·anon key, 테마(자동/라이트/다크), 백업·복원, 전체 초기화 |

- 자동 라이트/다크 테마, `viewport-fit=cover`와 `env(safe-area-inset-*)` 대응
- 서비스 워커로 오프라인에서도 앱 껍데기 로드
- **개인 연락처·API 키는 저장소에 넣지 않습니다.** 키는 각 기기 브라우저의 `localStorage`에만 저장되고 화면에는 가려서 표시됩니다.

## GitHub Pages로 열기

저장소 → **Settings → Pages** → Source를 `Deploy from a branch`, Branch를 `main` / `/(root)`로 저장하면
`https://kim071286-source.github.io/SSHR-Lunch/` 에서 열립니다. (`.nojekyll` 포함)

휴대폰에서 홈 화면에 추가하면 앱처럼 실행됩니다.
- iPhone: Safari 공유 → **홈 화면에 추가**
- Android: Chrome 메뉴 → **홈 화면에 추가**

## 공용 DB (선택, Supabase)

설정하지 않아도 이 기기에 모임과 응답이 저장됩니다. 여러 기기에서 응답을 모으려면 Supabase 무료 프로젝트를 만들고:

1. Supabase → **SQL Editor**에서 아래 SQL을 한 번 실행합니다.
2. Supabase → **Project Settings → API**에서 Project URL과 `anon` key를 복사합니다.
3. 앱 **설정 → 공용 DB**에 붙여 넣고 **연결 테스트**를 누릅니다.

```sql
create table if not exists public.lunch_rooms (
  id text primary key,
  title text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.lunch_rsvps (
  room_id text not null,
  member_id text not null,
  member text not null,
  status text not null default '미응답',
  menu text default '',
  updated_at timestamptz not null default now(),
  primary key (room_id, member_id)
);

alter table public.lunch_rooms enable row level security;
alter table public.lunch_rsvps enable row level security;

create policy lunch_rooms_all on public.lunch_rooms
  for all using (true) with check (true);

create policy lunch_rsvps_all on public.lunch_rsvps
  for all using (true) with check (true);
```

> `anon` key는 공개되어도 되는 키지만, 위 정책은 점심 모임 공유용으로 모든 읽기·쓰기를 허용합니다.
> 민감한 정보는 넣지 마세요. 응답은 10초마다 자동으로 맞춰집니다.

## 공공데이터포털 인증키 (선택)

[data.go.kr](https://www.data.go.kr)에서 **한국관광공사_국문 관광정보 서비스**(KorService1/KorService2) 활용 신청 후 인증키를
**설정 → 공공데이터포털 인증키**에 넣으면 `contentTypeId=39`(음식점)로 지역 음식점을 검색합니다.
Encoding 키와 Decoding 키를 모두 받아들입니다(키에 `%`가 있으면 Encoding으로 간주).
키가 없으면 예시 식당과 직접 추가한 식당, 지도 검색 링크를 사용합니다.

## 로컬에서 보기

```bash
python3 -m http.server 8080
# http://localhost:8080
```

## 파일

```
index.html            화면 구조(5개 탭, 바텀시트)
styles.css            모바일 우선 스타일, 라이트/다크 테마
app.js                메뉴·모임·멤버·식당·설정 로직, Supabase 동기화
manifest.webmanifest  PWA 매니페스트
sw.js                 오프라인 캐시 서비스 워커
icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
.nojekyll             GitHub Pages Jekyll 비활성화
```
