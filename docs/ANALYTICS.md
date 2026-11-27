# Analytics

## 구현 순서와 진행 상태

| 번호 | 작업 | 상태 |
| --- | --- | --- |
| 1 | 측정 기준·화면 이름·이벤트 계약 확정 | 반영. NSM의 2건/2일 기준 등 지표 정의 일부는 별도 확인 |
| 2 | UT 제거·공통 모듈 정리 | 반영 |
| 3 | 운영 환경 분리·Firebase·웹→네이티브 브릿지 | 반영. iOS만 적용 |
| 4 | 가입·로그인·로그아웃·사용자 속성·화면 조회 | 반영. 서버 집계 필드는 아래 보류 항목 참조 |
| 5 | 기록 세션·단계·완료·실패·취소·활성 시간 | 반영 |
| 6 | 과거 기록·지도·단골·리포트·취향카드·공유 | 반영 |
| 7 | 중복·누락·계정 분리·개인정보·빌드·운영 수신 검증 | 코드·빌드 검증 완료, 운영 수신 확인 대기 |
| 8 | Replay·히트맵 마스킹·터치·스크롤 품질 | 코드·실제 SDK 오프라인 검증 완료, 운영 재생·실기기 확인 대기. 기본 비활성 |

## 현재 적용 범위

UT 전용 이벤트·화면 코드·미션·체류시간·재시도 계측은 제거했다. 공통 이벤트 계약,
Mixpanel 초기화·사용자 식별, 네이티브에서 WebView로 전달하는 경로를 제공한다.
기존 UT 프로젝트의 과거 데이터나 대시보드는 삭제하지 않는다.

가입·로그인 성공, 사용자 식별·로그아웃 초기화, 웹·iOS 화면 조회를 연결했다.
Firebase/GA4 SDK·설정·브릿지와 기록·조회·공유 행동 이벤트를 연결했다. 허용한 캠페인의 웹·설치된 iOS 앱 직접 유입 추적을 GA 전용으로 연결했다. 설치 후 최초 실행까지의 자동 연결과 대시보드 구성은 남아 있다.
운영 Firebase 프로젝트 `chapchap-c674a`의 iOS 앱 설정 파일을 확인했다.
GA4 속성 `chapchap`(566074194)과 iOS 앱 스트림(16428263387)의 연결을 콘솔에서 확인했다.
Android Analytics는 적용 범위에서 제외한다. iOS 실제 수신 검증은 아직 완료하지 않았다.
화면 조회는 실제 화면·시트·기록 단계에서, 행동 이벤트는 사용자 동작·서버 저장 성공·콘텐츠 실제 노출 시점에서 전송한다.

### GA 담당 범위

GA는 신규 유입·서비스 성장·홍보 효과·이용 빈도·참여 시간·사용 환경·주요 화면 이용을 담당한다.
Mixpanel은 기록 퍼널·상세 행동·UX 분석을 담당하며 캠페인 유입 이벤트와 출처 속성은 수집하지 않는다.

| 요구사항 | 적용 방식 / 남은 확인 |
| --- | --- |
| 신규 사용자 수 | iOS의 설치 후 최초 실행 기준. Firebase 자동 `first_open` 수신 검증 필요. 일반 웹의 `first_visit`과 구분 |
| DAU·WAU·MAU | GA 활성 사용자. DAU는 일별, WAU는 한국 시간 월요일~일요일, MAU는 선택한 달의 고유 사용자이며 일별 수를 합산하지 않음 |
| 회원가입 전환율 | 최초 실행/방문 → `sign_up` 닫힌 퍼널 저장. 실제 수치와 기간 경계의 관찰 시간 확인 필요 |
| 평균 참여 시간 | 앱이 활성 상태인 참여 시간. 현재 탐색의 **세션당 평균 참여 시간**은 별도 지표이므로 사용자당 평균 참여 시간과 혼동하지 않음. 사용자당 평균 보고서 추가·수신 검증 필요 |
| D1·D7·D30 리텐션 | 첫 사용 한국 날짜 기준 정확히 해당 일에 복귀. 일별 일반 코호트 탐색 저장, 실제 수치 검증 필요 |
| 자동 이벤트 | `first_open`·`session_start`·`user_engagement`·`app_update`는 Firebase SDK에 맡기고 같은 이름을 수동 생성하지 않음. 운영 빌드 수신 확인 필요 |
| 직접 이벤트 | `screen_view`·`sign_up`·`login`·`record_completed`·`report_viewed`·`share` 연결. 일반 웹 화면은 `page_view`로 변환 |
| 화면 | 온보딩·Login·회원가입/이용약관·지도 홈·기록·기록 상세·단골리스트·리포트·취향카드·마이페이지를 정해진 화면명으로 집계. 로딩 후 실제 콘텐츠 노출 기준 유지 |
| 유입 경로 | 인스타그램·카카오 공유·QR·외부 링크의 허용 UTM을 GA로만 전달. 설치된 앱 직접 유입 구현, 설치를 거친 최초 실행의 사용자별 연결은 미구현 |
| 사용자 환경 | iOS SDK의 운영체제·기기 모델·앱 버전 및 지원 범위의 지역 보고서를 배포 후 확인. 상세 위치를 직접 전송하거나 지역 수집을 위해 위치 권한을 추가하지 않음 |

기존 결정대로 Android는 제외하고 운영 iOS와 일반 웹만 적용한다. 일반 웹 보고서와 iOS 앱 보고서는
플랫폼을 구분하며, 웹의 최초 방문을 앱의 최초 설치·실행으로 해석하지 않는다.
보고서 저장·SDK 초기화·테스트 통과는 실제 GA 서버 수신 확인을 대체하지 않는다.

## 인증과 사용자 속성

- 가입 약관 제출과 인증 정보 저장이 성공하면 `signup_completed`, 기존 회원의 소셜 로그인과 인증 정보 저장이 성공하면 `login`을 준비한다.
  서버 내 정보의 유효한 `userId`를 확인·식별한 다음 한 번 전송한다. 세션 복원·토큰 갱신·실패·취소는 성공 이벤트에 포함하지 않는다.
- 로그아웃·인증 만료·계정 전환에서는 식별자와 대기 중 인증 이벤트를 정리한다.
  React의 배치 처리 중 로그아웃 후 바로 로그인해도 초기화하며 이전 계정의 리포트 캐시를 제거한다.
- `user_id`는 SDK 사용자 식별자로 연결한다. 이메일·닉네임·토큰은 분석에 전달하지 않는다.
- `signup_date`는 이번 배포 이후 신규 가입 성공 시점의 UTC 날짜(YYYY-MM-DD)를 전송한다.
  현재 내 정보 API는 가입일을 제공하지 않아 기존 사용자의 가입일을 추정하지 않는다. 정확한 서버 가입일 동기화는 API 필드가 필요하다.
- 신규 가입에는 `has_report=false`, 생성된 월간 리포트의 유효한 `reportId`를 서버 응답에서 확인하면 `has_report=true`를 전송한다.
  조회 가능 연월·로딩·실패·선택한 월의 리포트 부재로 전체 보유 여부를 추정하지 않는다.
  아직 리포트를 조회하지 않은 기존 사용자의 보유 여부를 초기화하려면 서버의 계정별 집계 필드가 필요하다.
- `total_record_count`는 현재 API에 전체 누적 기록 수가 없어 보류한다.
  월별 건수·장소별 방문 수·클라이언트 로컬 증가값을 누적 기록 수로 전송하지 않는다.

## 호출 위치와 책임

- 웹 기능은 `shared/lib/analytics`의 `trackEvent`, `trackScreen`, `identifyUser`,
  `resetUser`, `setUserProperties`를 사용한다. Mixpanel SDK를 직접 가져오지 않는다.
- 공통 계약·런타임 검증은 `@chapchap/shared/analytics`, SDK 의존은 웹의
  `shared/lib/analytics/mixpanel.ts`에 둔다.
- 네이티브는 `trackNativeAnalyticsEvent`를 사용한다. Firebase는 앱 루트에서 웹 준비 신호와 독립적으로 수신한다.
  Mixpanel은 준비 신호 이후 메인 WebView로 전달하며 전달 전후 동일한 계약으로 검증한다. 대기 큐는 최신 100건으로 제한한다.
- 기존 인증 연동은 서버 `userId`로 식별하고 로그아웃·인증 만료 시 초기화한다.
  초기화 실패 시 이전 계정으로 추가 수집하지 않는다.

```ts
import { ANALYTICS_EVENTS, trackEvent } from '@/shared/lib/analytics';

trackEvent(ANALYTICS_EVENTS.recordStarted, {
  record_session_id: crypto.randomUUID(),
});
```

## 환경과 개인정보

```dotenv
VITE_ANALYTICS_ENABLED=false
VITE_GA_MEASUREMENT_ID=
VITE_MIXPANEL_PROJECT_TOKEN=
VITE_MIXPANEL_REPLAY_ENABLED=false
VITE_MIXPANEL_SESSION_REPLAY_PERCENT=0
```

운영 배포 환경에서만 수집한다. 개발·스테이징용 분석 프로젝트는 만들지 않는다.
`production` 모드의 프로덕션 빌드, `VITE_ANALYTICS_ENABLED=true`, 운영 토큰이 모두 필요하다.
main 운영 배포 워크플로에서만 수집 플래그를 true로 주입하며 다른 브랜치의 수동 배포는 false다.
로컬·테스트·미리보기 환경에서는 false를 유지한다. 토큰만 있으면 초기화하지 않는다.
운영 빌드 산출물을 로컬에서 실행해도 localhost·루프백·사설 IP에서는 SDK를 초기화하지 않는다.
환경 변수는 빌드 시 적용된다. 이 변경을 반영한 배포가 완료되어야 새 설정이 적용된다.
새 앱은 WebView에 수집 환경을 주입하므로 개발·preview 앱이 운영 웹을 열어도 웹 SDK가 수집하지 않는다.
앱이 환경 정보를 주입하지 않거나 잘못된 정보를 보내면 수집하지 않는다. 일반 브라우저는 운영 웹 정책을 적용한다.

기본 속성은 `app`(web/mobile), `analytics_environment`, 익명 `device_id`다.
WebView 여부를 확인해 앱 내 웹 이벤트도 mobile로 구분한다.
UT 저장소와 분리된 SDK 저장소를 사용하며 로그인 시 서버 ID로 다시 연결한다.

이벤트별 허용 속성·필수값·코드를 타입과 런타임에서 검사한다. 추가 속성, 자유 입력,
알 수 없는 이벤트·코드, 음수·무한대·NaN은 전송하지 않는다. 식별값에는 이름·이메일·전화번호·토큰을 사용하지 않는다.
기록 세션 ID는 사용자 데이터와 무관하게 만든 UUID v4다.
사용자 프로필은 `signup_date`(YYYY-MM-DD), `total_record_count`(0 이상 정수),
`has_report`만 허용하며 user_id는 별도 식별 API로 연결한다.

일반 Autocapture와 자동 Page View는 비활성화한다. Replay를 명시적으로 활성화한 대상에서는 아래의 제한된 히트맵 이벤트만 별도 허용한다. URL·referrer·자동 UTM 수집은 차단한다.
아래 캠페인 허용 목록을 통과한 코드만 별도 경로로 전달한다.
SDK 오류 원문은 서비스 오류나 로그로 전파하지 않는다.

Replay는 기본 비활성·0%다. 입력·텍스트 마스킹 외에 사진·지도·소비 내역·동적 접근성 속성의
DOM 전체를 차단한다. 세부 설정과 검증 범위는 아래 Replay 절을 따른다.

## GA/Firebase 운영 설정

Firebase 프로젝트 `chapchap-c674a`의 iOS 설정 파일을 로컬에 준비했으며 번들 ID `kr.chapchap.app`과 일치한다.
콘솔에서 GA4 연결과 iOS 앱 스트림 등록을 확인했다. plist의 `IS_ANALYTICS_ENABLED` 값으로 콘솔 연결 여부를 판단하지 않는다.
iOS production 빌드는 수집 플래그를 켜고, Android·preview·개발 빌드는 비활성 상태를 유지한다.
별도 개발 프로젝트는 만들지 않는다. 운영 프로젝트의 iOS 앱 스트림을 사용하고,
일반 브라우저도 측정하려면 연결된 GA4 속성에 웹 스트림을 추가한다.

| 실행 환경 | GA 전송 경로 | 활성화 조건 |
| --- | --- | --- |
| 일반 브라우저 | Google 태그 → GA4 웹 스트림 | 운영 배포 수집 플래그와 유효한 `VITE_GA_MEASUREMENT_ID` |
| 앱 내부 웹 화면 | `analyticsCommand` 브릿지 → Firebase 앱 스트림 | 운영 웹 수집 정책과 설정된 운영 네이티브 SDK |
| 네이티브 화면 | 앱 루트에서 즉시 Firebase 앱 스트림에 기록 | 설정된 운영 네이티브 SDK |

WebView에는 Google 웹 태그를 설치하지 않는다. 네이티브 이벤트가 Mixpanel용으로 웹에 돌아와도
GA로 다시 전송하지 않는다. 브릿지 수신 화면은 기존 trusted origin 검사 후 이벤트·명령 속성을 재검증한다.
로그인·로그아웃·사용자 속성·이벤트 명령은 Firebase에서 순서대로 처리한다.

### 운영 빌드 설정

1. 운영 Firebase 프로젝트와 GA4 속성 연결은 확인 완료했다.
2. iOS 앱(`kr.chapchap.app`) 등록은 완료했다. Android 연동은 진행하지 않는다.
3. iOS의 `GoogleService-Info.plist`를 EAS production File 환경변수 `GOOGLE_SERVICES_PLIST`로 등록한다.
   로컬 설정이 필요하면 `apps/mobile` 기준 파일 경로 또는 절대 경로를 사용한다. 설정 파일은 커밋하지 않는다.
4. EAS production 프로필의 iOS 설정에 `EXPO_PUBLIC_FIREBASE_ANALYTICS_ENABLED=true`와
   `FIREBASE_BUILD_PLATFORM=ios`를 적용했다. Android 공통 기본값은 false다.
   `EXPO_PUBLIC_APP_ENV=production`, 운영 웹 주소, 빌드 설정의 활성 상태가 모두 맞아야 수집한다.
   preview 프로필은 false로 고정하며, 플래그를 켜지 않은 빌드는 Firebase 기본 앱 설정과 런타임 초기화를 생략한다.
   true로 켰는데 파일이 누락되면 잘못된 운영 빌드를 만들지 않도록 빌드 설정 단계에서 실패한다.
5. 웹 스트림을 사용한다면 GitHub Actions 변수 `VITE_GA_MEASUREMENT_ID`에 `G-...` ID를 넣고 웹을 배포한다.
   ID가 없으면 일반 웹 태그를 설치하지 않는다. 앱의 Firebase 전송에는 이 ID가 필요하지 않다.
6. 새 네이티브 앱을 빌드·설치하고 운영 설정으로 DebugView·실시간 수집을 검증한다.
   웹 배포만으로 이전 앱에 Firebase SDK를 추가할 수는 없다.

React Native Firebase 27은 iOS에서 SPM·동적 프레임워크를 사용한다.
SDK 네이티브 의존성이 자동 연결되므로 비활성 빌드에도 `useFrameworks=dynamic`과 광고 ID 제외 플러그인을 적용한다.
기존 빌드 옵션은 보존하며, 실제 Firebase 기본 앱 설정 플러그인과 서비스 파일은 활성 빌드에만 추가한다.
네이티브 Firebase 자동 수집은 기본 off이고 운영 런타임이 초기 식별자를 정리한 뒤 활성화한다.
비운영 빌드는 네이티브 수집 비활성 설정도 적용해 SDK 시작 전부터 차단한다.
광고 ID·IDFV·광고 개인화·자동 화면 추적은 사용하지 않는다.

[React Native Firebase 설치 안내](https://rnfirebase.io/#expo),
[Analytics 설정 안내](https://rnfirebase.io/analytics/usage)를 기준으로 구성했다.
iOS 서비스 파일 연결, CocoaPods 설치, Release 시뮬레이터 네이티브 빌드·설치·실행을 확인했다.
Firebase 초기화와 수집 활성화 로그도 확인했다. 서버 수신과 실기기 검증은 별도로 확인해야 한다.
로컬 검증에서는 Google 분석 서버 요청에 연결 끊김·응답 파싱 오류가 발생했고,
DebugView는 기기 0대·이벤트 0건이었다. 따라서 서버 전송 성공으로 판단하지 않는다.

### GA 이벤트 매핑

| 공통 이벤트 | GA 이벤트 |
| --- | --- |
| campaign_opened | campaign_details |
| signup_completed | sign_up |
| login | login |
| screen_view | 일반 웹은 page_view, 앱은 screen_view |
| record_completed | record_completed |
| report_viewed | report_viewed |
| share_clicked | share |

공유는 현재 공통 계약에 따라 공유 버튼 클릭 시점이다. 실제 공유 완료나 수신 성공을 뜻하지 않는다.
`app_opened`를 `first_open`이나 `session_start`로 치환하지 않는다. 앱의 자동 이벤트는 Firebase에 맡긴다.
기록 단계 등 나머지 상세 행동은 Mixpanel에만 전송한다.

웹 태그의 자동 Page View를 끄고 페이지 URL·referrer 대신 고정 origin과 정해진 화면 이름만 전달한다.
GA4 웹 스트림의 향상된 측정도 꺼서 URL 변경·폼·스크롤 등 자동 수집이 수동 계측을 우회하지 않게 한다.
유입 추적은 아래 허용 목록의 캠페인 코드만 별도 연결한다.

## 운영 이벤트 계약

이벤트는 `snake_case`, 속성은 아래 허용 목록만 사용한다. 공통 모듈에 GA 전송과 이름 매핑을 연결했다.
아래 이벤트를 생성 기록·조회·공유 흐름에 연결했다.

| 이벤트 | 필수 속성 |
| --- | --- |
| campaign_opened | source, medium, campaign — 등록된 조합만 허용. GA 전용 내부 이벤트, Mixpanel 제외 |
| app_opened | 없음 |
| signup_completed | 없음 |
| login | 없음 |
| screen_view | screen_name |
| record_started | record_session_id |
| record_method_selected | record_session_id, method |
| record_step_viewed | record_session_id, step |
| sticker_selected | record_session_id, sticker_type |
| record_completed | record_session_id, method, sticker_type, duration_sec |
| record_cancelled | record_session_id, step, duration_sec |
| record_save_failed | record_session_id, error_type, duration_sec |
| map_sticker_clicked | category |
| record_detail_viewed | entry_source, is_past_record |
| favorite_list_viewed | 없음 |
| report_viewed | report_month, record_count |
| taste_card_viewed | taste_type — 서버의 네 자리 코드만 허용 |
| share_clicked | content_type |

- `method`: manual / receipt
- `sticker_type`: basic / custom. 스티커가 없는 기존 네이티브 영수증 저장의 완료 이벤트만 none을 허용한다. 선택 이벤트에는 none을 허용하지 않는다.
- `step`: method / sticker / camera / crop / processing / form / place_search / receipt_confirm
- `screen_name`: 공유 `ANALYTICS_SCREEN_NAMES`의 허용 이름만 사용
- `error_type`: network / timeout / validation / unauthorized / upload / server / unknown
- `entry_source`: map / history / favorite_list / report / after_save
- `content_type`: report / taste_card / record
- `category`: 공유 `SPENDING_CATEGORIES`의 코드만 사용
- `report_month`: YYYY-MM, `record_count`: 0 이상 정수, `duration_sec`: 0 이상 유한한 초 단위 수

취향 유형은 기존 서버 연동 코드의 `RHDP` 형식(방문 R/N, 범위 H/W, 시간 D/M, 리듬 P/F)만 허용한다.
알 수 없는 유형·표시용 제목·키워드·닉네임을 취향 코드로 대체하지 않는다.

### 행동 이벤트의 발생 기준

- `app_opened`: 일반 웹은 문서 시작 시 한 번, iOS는 앱 시작과 백그라운드에서 활성 상태로 복귀할 때 수집한다.
  권한 팝업 등 inactive→active 전환만으로 앱 실행을 추가하지 않는다. WebView는 네이티브 이벤트와 중복하지 않는다.
- 생성 기록 진입에서 UUID 세션을 만들고 `record_started`를 한 번 보낸다.
  사진·기본 스티커 경로는 manual, 영수증 인식 요청은 receipt 방식 선택이다.
  최종 완료의 method는 실제 저장 요청의 `receiptImageId` 유무로 정한다.
- `record_step_viewed`는 방법·스티커·촬영·자르기·처리·입력·장소 검색·영수증 확인 단계 전환마다 보낸다.
  같은 단계의 리렌더는 제외하고 검색 왕복·재시도는 같은 세션을 유지한다.
  `sticker_selected`는 선택한 스티커가 기록 미디어로 확정될 때 전송한다.
- 신규 생성 API 성공을 확인하면 캐시 갱신·화면 이동 전에 `record_completed`를 한 번 전송한다.
  수정 저장은 생성 이벤트에 포함하지 않는다.
- 전체 기록의 닫기·종료 확인 완료만 `record_cancelled`이다. 이미지 변경 취소·OCR 촬영 취소·종료 확인 없는 뒤로 가기·강제 종료는 전체 취소로 추정하지 않는다.
  확인 없이 경로를 떠난 세션은 종료하되 취소 이벤트를 만들지 않는다.
- `record_save_failed`는 검증·미디어 준비·신규 저장 실패를 분류한 코드만 전송한다.
  요청 취소·중복 제출은 제외하고 원본 오류 메시지·서버 본문은 보내지 않는다.
- iOS는 웹에서 보낸 검증된 기록 명령을 네이티브의 단일 타이머가 처리한다.
  AppState가 active인 시간만 합산하므로 촬영·장소 검색·이미지 처리 중의 시간을 포함하고 inactive·background 시간은 제외한다.
  일반 웹은 문서가 보이는 시간만 단일 웹 타이머로 계산한다. 브릿지에서 시간을 직접 전달받거나 두 타이머를 더하지 않는다.
- 지도 스티커를 직접 선택할 때 `map_sticker_clicked`를 전송한다. 프로그램에 의한 지도 포커스 이동에는 발생시키지 않는다.
- `record_detail_viewed`는 가게 상세의 개별 소비 기록이 실제 보인 시점에 기록별·진입별 1회 전송한다.
  소비 날짜가 한국 시간의 오늘보다 이전일 때만 `is_past_record=true`이며 오늘·미래 기록은 false다.
  저장 직후 자동으로 표시하는 장소 요약은 개별 기록 상세 조회로 집계하지 않는다.
- 단골 요약·전체 목록은 로딩 완료 후 실제 보일 때 `favorite_list_viewed`를 진입당 1회 전송한다.
- `report_viewed`는 생성된 월별 상세 리포트의 실제 노출을 확인한 뒤 월별·진입별 1회 전송한다.
  원본 서버의 월별 기록 수가 없으면 0으로 대체하지 않고 보류한다. 리포트 홈·미생성·로딩·오류는 화면 조회만 집계한다.
- `taste_card_viewed`는 실제 표시되는 유효한 서버 유형의 카드만 카드별·진입별 1회 전송한다.
  카드 캐러셀의 비선택 카드·이미지 저장용 숨김 사본은 제외하며 공유 페이지의 공개 카드 조회도 포함한다.
- `share_clicked`는 현재 제공하는 취향카드 공유 메뉴 버튼 클릭이며 공유 완료·이미지 다운로드 횟수를 뜻하지 않는다.
- 리포트·카드·단골·상세 기록의 재조회·재렌더·스크롤 재노출은 중복하지 않는다.
  상세의 스크롤 위치를 복원하는 동안 숨긴 콘텐츠도 제외한다.

웹과 iOS의 새 기록 명령을 함께 반영해야 앱에서 세션·시간을 수집할 수 있다. 웹 배포만으로 이전 앱의 브릿지에 새 기능이 추가되지는 않는다.

## Figma 화면 이름

[와이어프레임 페이지](https://www.figma.com/design/Xs5y7yBsOeguEwnwuWVGBJ?node-id=1-2)의
실제 프레임 이름을 `screen_name`으로 사용한다. 대소문자·공백·한글을 임의로 바꾸지 않는다.
온보딩·로그인·이용약관은 합의한 예외로 `Onboarding`, `Login`, `Terms`, `TermsDetail`을 사용한다.
`screen_view` 같은 이벤트 이름과 `method`, `step` 같은 행동 속성은 기존 운영 계약을 유지한다.
UT 미션·완료·체류시간 이벤트는 다시 추가하지 않는다.

프레임 이름은 `packages/shared/src/analytics/constants.ts`의 `ANALYTICS_SCREEN_NAMES`에서
한 번 정의하고 타입·런타임 허용 목록이 같은 상수를 참조한다.

| 화면 | 분석 화면 이름 |
| --- | --- |
| 온보딩 | `Onboarding` |
| 로그인 | `Login` |
| 가입 약관 | `Terms` |
| 약관 상세 | `TermsDetail` |
| 지도 홈 | `MAP_Main` |
| 지도 검색 | `MAP_Search_01`, `MAP_Search_02` |
| 단골리스트 | `MAP_FrequentPlaces_01`, `MAP_FrequentPlaces_02` |
| 가게 요약·상세 | `MAP_PlaceDetail_01`, `MAP_PlaceDetail_02` |
| 소비 기록 목록 | `MAP_SpendingHistory` |
| 기록 방식 선택 | `REC_Method` |
| 사진 선택 | `REC_Photo_Select` |
| 스티커 선택 | `REC_Choose Sticker` |
| 스티커 선택 완료 | `REC_Choose Sticker_Selected` |
| 사진 촬영 | `REC_Take picture` |
| 사진 자르기 | `REC_Cut photo` |
| 스티커 생성 | `REC_Create Sticker` |
| 스티커 생성 애니메이션 | `REC_Create Sticker_animation` |
| 기록 입력 | `REC_Form_Default`, `REC_Form_Filled` |
| 영수증 촬영 | `REC_ReceiptScan` |
| 영수증 확인 | `REC_ReceiptReview` |
| 리포트 홈 | `REP01` |
| 월별 상세 리포트 | `REP02` |
| 취향카드 공유 화면 | `share screen` |
| 마이페이지 | `Account` |
| 알림 목록·설정 | `Alarm list`, `Alarm Setting` |
| 좋아요 목록 | `Liked Items` |

동일한 프레임 이름이 여러 번 등장하므로 분석 이름에 노드 ID를 붙이지 않는다.
지도 검색과 기록 장소 검색은 각각 `MAP_Search_01`, `REC_PlaceSearch_01`로 수집한다.
검색어·검색 결과 변경만으로 02 화면 이벤트를 보내지 않는다.
단골 목록은 홈 시트 `MAP_FrequentPlaces_01`, 전체 목록 페이지 `MAP_FrequentPlaces_02`로 구분한다.
입력 완료·스티커 선택 상태인 `REC_Form_Filled`, `REC_Choose Sticker_Selected`는 입력값 변경이므로 별도 화면 조회를 보내지 않는다.
현재 사진 선택 진입은 `REC_Photo_Select`이고 별도 기록 방식 선택 화면이 없어 `REC_Method`를 임의로 전송하지 않는다.

기존 Figma 매핑에 없던 구현 화면·시트는 아래 보조 이름으로 구분한다. 이 이름들은 Figma에서 확인한 프레임 이름이 아니다.

| 구현 화면·시트 | 분석 이름 |
| --- | --- |
| 프로필 수정 | `ProfileEdit` |
| 약관 목록 | `Policies` |
| 월별 기록 목록 | `MonthlyRecords` |
| 기록 이미지 변경 | `RecordImageChange` |
| 방문 일시 선택(웹·iOS) | `RecordVisitDateTime` |
| 리포트 월 선택 | `ReportMonthPicker` |
| 리포트 공유 메뉴 | `ReportShare` |
| 단골 집계 기간 선택 | `ReportPeriodFilter` |

동일 화면의 리렌더·StrictMode 재실행은 중복 집계하지 않고, 화면·시트 재진입은 새 조회로 집계한다.
리포트·공유 취향카드는 로딩 후 IntersectionObserver로 실제 노출을 확인해 진입당 1회 수집한다.
이미지 저장용으로 화면 밖에 렌더링하는 취향카드는 제외한다.
네이티브 카메라·영수증 확인은 네이티브에서 수집하며 장소 검색 WebView는 웹에서만 수집한다.
네이티브 화면에 가려진 메인 WebView의 변경은 수집하지 않는다.
앱 복귀·입력값 변경·오류·토스트만으로 화면을 추가하지 않는다. 확인용 다이얼로그는 독립 화면으로 취급하지 않는다.
독립적인 화면·바텀시트·기록 단계로 전환할 때만 화면 조회를 집계한다.
입력값 변경·오류·토스트만으로는 새 화면 조회를 보내지 않는다.
`REC_Form_Filled`, `REC_Choose Sticker_Selected` 같은 상태 이름이 상수에 있어도,
같은 화면에서 입력값이나 선택값만 변경된 경우에는 별도 화면 조회로 집계하지 않는다.
`MAP_PlaceDetail_FirstVisitToast` 같은 저장 직후 안내를 별도 화면 조회로 집계하지 않는다.
리포트 내부 취향카드 노출은 `taste_card_viewed` 이벤트로 구분하며 공유 화면 조회와 섞지 않는다.
Figma 이름을 변경할 때는 분석 이력이 나뉠 수 있으므로 상수·검증·문서를 함께 검토한다.

## 후속 계측 기준

- 기록 세션은 생성 진입부터 저장 성공 또는 명시적 종료까지 유지한다. 카메라·가게 검색 왕복과 저장 재시도에서 새로 만들지 않는다.
- 저장 완료는 신규 생성 API 성공으로 판단한다. 수정·버튼 클릭·성공 화면 진입을 저장 완료로 집계하지 않는다.
- 직접 취소는 종료 확인 후 발생시킨다. 강제 종료·앱 백그라운드를 취소로 보내지 않는다.
- 저장 직후 자동 상세 노출은 `entry_source=after_save`, `is_past_record=false`로 재조회에서 제외한다.
- 사용자 속성의 현재 데이터 출처와 미연결 항목은 위 인증과 사용자 속성 절을 따른다.

### 확정된 측정 기준

- 주간 집계는 한국 시간(`Asia/Seoul`) 월요일 00:00부터 다음 월요일 00:00 직전까지로 한다.
- 리텐션은 첫 사용일을 D0으로 두고 한국 시간 기준 정확히 D1·D7·D30일째 재방문을 계산한다.
  N일 이후의 누적 재방문이나 가입일 기준으로 대체하지 않는다.
- 기록 완료율은 사용자 수가 아닌 기록 시도 수를 기준으로 계산한다.
  `저장 완료한 기록 시도 수 / 전체 기록 시작 수 × 100`이며, 시도는 `record_session_id`로 구분한다.
  `record_started`의 고유 ID 중 같은 ID의 `record_completed`가 있는 시도만 완료로 집계한다.
  촬영·검색 왕복과 저장 실패 후 재시도는 같은 시도로 유지하며 이벤트 건수를 단순 합산하지 않는다.
  저장하지 않고 종료·이탈한 시도도 시작 수에 포함하고, 종료 후 새로 진입하면 별도 시도로 계산한다.
- 기록 소요 시간은 기록 시작부터 저장 성공까지 기록 흐름을 실제로 이용한 활성 시간을 합산한다.
  촬영·검색·이미지 처리 시간도 포함하고, 앱 백그라운드·문서 숨김 등 비활성 시간은 제외한다.
  웹과 네이티브를 오가는 구간도 동일한 기록 세션으로 유지하고 중복 합산하지 않는다.
- 화면 조회는 독립적인 화면·바텀시트·기록 단계 전환만 집계한다. 입력값 변경·오류·토스트는 제외한다.
- 리포트·취향카드 조회는 데이터 로딩 후 해당 콘텐츠가 실제 화면에 보일 때, 한 번의 진입당 1회 집계한다.
  같은 진입 중 재렌더링·데이터 재조회·스크롤에 따른 재노출로 중복 집계하지 않는다.
  화면을 떠났다가 새로 진입한 경우에는 다시 집계할 수 있다.
- 히트맵은 개인정보 마스킹을 유지하고 지도 스티커는 `map_sticker_clicked` 행동 이벤트로 분석한다.
  Replay 비율은 실기기 검증 후 결정하며, 그전까지 비활성·0%를 유지한다.

과거 기록 재조회율과 리포트 조회율의 분모·집계 대상은 아직 미확정이다.
기존에 확정한 과거 기록의 날짜 기준과 콘텐츠 실제 노출 기준은 유지한다.

아래 표에서 확정한 항목은 위 기준을 적용한다. 나머지 제안과 확인 사항은 추가 확정 후 반영한다.

| 지표 | 제안 기준 / 확인 사항 |
| --- | --- |
| 북극성 지표 | 초기 후보는 주간 신규 저장 2건 이상 사용자 수. **주간 집계 확정:** 한국 시간 월요일~일요일 |
| 첫 기록 완료율 | 가입 후 24시간 이내 첫 신규 저장 사용자 / 가입 후 24시간 관찰이 끝난 사용자 |
| 기록 완료율 | **확정:** 시작한 고유 `record_session_id` 중 저장 완료한 ID 수 / 전체 시작 ID 수 × 100. 기록 과정 이탈 분석을 위한 시도 기준 |
| 기록 소요 시간 | **확정:** 완료 세션에서 실제로 기록 흐름을 이용한 활성 시간 합계. 촬영·검색·이미지 처리 포함, 비활성 시간 제외 |
| 과거 기록 재조회율 | **조회 조건 확정:** 한국 시간 기준 이전 날짜의 기록 상세 실제 조회, 오늘 기록·저장 직후 자동 노출 제외. **분모 미확정:** 전체 기록 보유자 또는 해당 주 방문한 기록 보유자 |
| 리포트 조회율 | **조회 시점 확정:** 데이터 로딩 후 콘텐츠가 실제 보일 때 진입당 1회. **집계 대상·분모 미확정:** 전체 리포트 보유자 또는 해당 월 제공 대상자. 서버 제공 대상 데이터도 필요 |
| D1·D7·D30 리텐션 | **확정:** 첫 사용일 D0 기준 한국 시간으로 정확히 1·7·30일째 재방문 |

대시보드 반영 TODO:

- [x] Mixpanel 프로젝트 4064340의 시간대를 `US/Pacific`에서 `Asia/Seoul`로 저장하고 주 시작일 월요일을 확인했다.
- [x] GA 속성 566074194의 보고 시간대가 대한민국(GMT+09:00)인 것을 확인했다.
- [x] GA 성장 탐색의 기간을 '지난주 → 월요일~일요일'로 저장했다. 날짜 선택기의 기본 일요일 시작 대신 사용한다.
- [x] GA 신규·활성 사용자, 화면·참여 시간, 세션/최초 유입 경로, 첫 사용→가입 퍼널, 기간 활성 사용자 탭을 저장했다.
- [ ] GA 실제 수신 후 각 탭의 수치·가입 전환·캠페인 분류를 검증한다.
- [ ] 기록 완료율을 고유 `record_session_id` 기준으로 구성한다.
- [x] GA에 첫 번째 터치(획득일) 코호트·일별·일반 계산·활성 사용자/동질 집단 크기의 비율로 리텐션 탐색 보고서를 저장했다.
- [ ] GA 리텐션 실제 수신 후 기간을 갱신하고 D1·D7·D30 수치를 검증한다.
- [ ] Mixpanel에 첫 `app_opened` 기준 정확한 D1·D7·D30 리텐션을 구성한다.
- [ ] 과거 기록 재조회율·리포트 조회율은 사용자 요청에 따라 계속 보류한다. 분모 확정 및 필요한 서버 데이터 확보 후 구성한다.
- [ ] Mixpanel 주간 2회 이상 기록 사용자, 가입 후 24시간 내 첫 기록, 기록 소요 시간과 핵심 퍼널 3종은 새 이벤트 수신 후 구성한다.

2026-11-28 콘솔 반영 결과:

- [찹찹 운영 지표 대시보드](https://mixpanel.com/project/4064340/view/4560790/app/boards#id=11676770)를 생성하고 확정 기준·보류 항목을 텍스트 카드로 저장했다.
  현재는 실제 차트가 없는 기준 안내 대시보드다. 퍼널 이벤트 선택 목록에는 기존 UT 이벤트만 있고 `record_started` 검색 결과가 없어 완료율 보고서는 저장하지 않았다.
  새 웹·iOS 배포 후 새 이벤트와 `record_session_id`가 수신되어야 완료율·리텐션 보고서 구성을 이어갈 수 있다.
  기존 UT 이벤트와 과거 Replay 이력은 새 계측 수신 검증의 근거로 사용하지 않는다.
  전체 이벤트 렉시콘에서도 `record_` 검색 결과가 0건인 것을 다시 확인했다.
- [GA 성장·활성 사용자·화면·유입 탐색](https://analytics.google.com/analytics/web/#/analysis/a417600210p566074194/edit/EV_OUk0qS_C5CjYcPdPrpg)을 저장하고 새로고침 후 유지되는 것을 확인했다.
  - 일별 신규·활성 사용자: 날짜별 새 사용자 수·활성 사용자·세션당 평균 참여 시간.
  - 화면별 이용·참여 시간: 페이지 제목 및 화면 이름별 활성 사용자·조회수·세션당 평균 참여 시간.
  - 세션 유입 경로: 세션 소스/매체별 활성 사용자·세션당 평균 참여 시간.
  - 신규 사용자 유입 경로: 첫 사용자 소스/매체별 새 사용자 수·활성 사용자.
  - 첫 사용→회원가입: 닫힌 퍼널, 이벤트 이름 `^(first_open|first_visit)$` → 정확히 `sign_up`, 간접 후속 단계 허용, 추가 시간 제한 없음.
    선택 기간 안의 최초 실행·방문 사용자가 가입으로 이어진 전환을 본다. 기간 마지막에 유입된 사용자는 관찰 시간이 짧으므로 확정 전환율로 해석하지 않는다.
  - 기간 활성 사용자 · 주·월 선택: 행/열 분류 없이 기간 전체 활성 사용자를 중복 제거해 집계한다. DAU를 합산하지 않는다.
    WAU는 '지난주 → 월요일~일요일', MAU는 '지난달' 또는 원하는 달의 첫날~마지막 날을 선택한다.
  기간은 탐색 전체 탭에 공통 적용된다. 기본은 지난주 월요일~일요일(확인 당시 2026-11-16~22)이다.
  주·월별 자동 추이 차트는 아직 구성하지 않았다. 이 탭은 선택한 한 주/한 달의 고유 활성 사용자 확인용이다.
  현재 모든 표에 사용 가능한 데이터가 없으므로 보고서 설정 저장과 실제 수신·수치 검증을 구분한다.
- [GA 일별 리텐션 탐색](https://analytics.google.com/analytics/web/#/analysis/a417600210p566074194/edit/TbKCoj1dQlql7QIrGKl3Gw)을 생성했다.
  첫 번째 터치(획득일) 이후 해당 일에 이벤트가 있는 활성 사용자의 비율이며 누적·최근 계산은 사용하지 않는다.
  날짜는 2026-09-29~2026-11-27로 저장되어 있고 D30 열까지 확인했다. 현재 사용자 데이터가 없으므로 수치 검증은 미완료다.
  실제 수집 개시 후 조회 기간을 반드시 갱신해야 한다. 이 탐색은 GA의 기기 데이터 기반 코호트이며 Mixpanel의 계정 식별 기준 리텐션과 구분한다.

## 수집 검증과 운영 확인 (7번)

2026-11-28 검증 기준이다. 테스트의 SDK 모의 호출·오프라인 전송 본문 검사는 실제 서버 수신을 뜻하지 않는다.

| 항목 | 검증 결과 |
| --- | --- |
| 중복·누락 | StrictMode·리렌더·화면 복귀·WebView 재로딩·저장 재시도·콘텐츠 재노출 테스트. 같은 웹 화면으로 단순 복귀할 때 조회를 추가하지 않도록 수정 |
| 네이티브 독립 수집 | Firebase는 메인 WebView 준비와 독립적으로 즉시 수신. Mixpanel 큐만 웹 준비까지 대기하며 반복 준비 신호로 재전송하지 않음 |
| 계정 분리 | 로그인 식별·로그아웃·인증 만료·계정 교체 및 SDK reset/identify 실패 시 수집 중단 테스트 |
| 개인정보 | 공통 계약 검증과 SDK 최종 전송 hook의 허용 목록을 이중 적용. 저장소·SDK 기본 속성의 URL·referrer·자유 텍스트도 제거 |
| 자동 검사 | 웹·iOS·공통 테스트, 타입, lint, 웹 production build, iOS Expo export |
| 실제 iOS 빌드 | Firebase 활성 production 설정의 Release 시뮬레이터 빌드·설치·실행 성공 |
| Firebase 수신 | 초기화·수집 활성화는 확인. 업로드 -1005(연결 끊김), 설정 요청 -1017(응답 파싱 오류) 반복. 새 DebugView 탭에서도 기기 0대·이벤트 0건. **미확인** |
| Mixpanel 수신 | 운영 프로젝트 로그인 완료. 보고서 이벤트 선택 목록에 기존 UT 이벤트만 확인했고 `record_started` 검색 결과는 없음. 새 계측 이벤트 수신은 **미확인** |
| 변경 코드의 운영 동작 | 이 브랜치의 웹·iOS 앱 배포 후 확인 필요. 현재 운영 웹의 이전 코드로 새 계측의 수신을 판정하지 않음 |

운영 수신 확인 순서:

1. 새 웹과 iOS 빌드를 함께 반영하고 운영 프로젝트·앱 버전·배포 SHA를 기록한다.
2. iOS DebugView에서 화면 전환 1회당 screen_view 1건, 기록 신규 저장 1회당 record_completed 1건을 확인한다.
   일반 웹은 웹 스트림이 설정된 경우 page_view를 확인한다. WebView의 웹 스트림 중복 수신은 없어야 한다.
3. Mixpanel Events에서 동일 동작의 이벤트 순서·record_session_id·method·duration_sec를 대조한다.
   백그라운드 시간을 제외하고 카메라·검색·처리 시간은 포함하는지 실기기에서 확인한다.
4. 계정 A 로그아웃→계정 B 로그인 후 B의 이벤트·프로필에 A의 식별자·보유 리포트가 섞이지 않는지 확인한다.
5. 오늘/어제 소비 기록, 저장 직후 화면, 로딩·에러·숨김 카드, 재렌더·재진입을 대조한다.
   과거 기록 true는 KST 기준 어제 이전만 허용한다.
6. GA·Mixpanel 원본 속성에 이메일·닉네임·검색어·메모·사진 URL·상세 위치·인증 토큰이 없는지 확인한다.
   검증을 마치면 Firebase Debug 모드를 끈다. 이번 로컬 검사에서도 Debug 모드를 해제하고 앱을 종료했다.

## Replay·히트맵 (8번)

`VITE_MIXPANEL_REPLAY_ENABLED=false`, `VITE_MIXPANEL_SESSION_REPLAY_PERCENT=0`을 유지한다.
GitHub Actions에서도 main의 명시적 활성화 변수만 허용한다. 기본 SDK 자동 녹화는 항상 0%이고,
식별된 로그인 사용자 중 샘플링된 사용자만 대상 URL의 DOM 반영 후 수동 녹화한다.
로그인·검색·공유·동적 ID 경로 및 query/hash가 있는 URL은 대상에서 제외한다.
따라서 월 선택으로 query가 붙은 과거 월 리포트도 녹화에서 제외하며 일반 report_viewed는 계속 수집한다.

일반 이벤트 인스턴스는 익명 식별자를 보존한다. Replay는 같은 프로젝트의 별도 메모리 전용 SDK
인스턴스를 사용한다(`disable_persistence=true`). SDK가 IndexedDB의 이전 녹화를 로그인·검색 화면에서
자동 복원하는 경로를 피하기 위한 설정이다. 새로고침·강제 종료 시 미전송 녹화는 유실될 수 있다.
두 인스턴스는 같은 서버 사용자 ID를 사용하고 녹화 중의 일반 이벤트에는 Replay ID를 함께 전달한다.
계정 변경·로그아웃·문서 숨김·네이티브 화면 이동·경로 변경 전 녹화를 중단한다.
네이티브 카메라·사진 라이브러리 UI 자체는 웹 Replay로 녹화하지 않는다.

| 대상 | 보존하는 조작 정보 | 차단하는 콘텐츠 / 한계 |
| --- | --- | --- |
| 지도 홈 | 기록 버튼·검색 진입 버튼의 고정 ID와 터치 좌표 | 지도 타일·스티커·좌표 전체 차단. 지도 스티커 발견 여부는 map_sticker_clicked 이벤트로 보완 |
| 기록하기·스티커 | 촬영/갤러리/기본 스티커 선택·선택 확정·저장 버튼의 고정 ID와 터치 좌표 | 원본/커스텀 사진·입력·메모·날짜·선택 장소·다운로드 링크 차단 |
| 리포트 | 카드·목록·차트의 배치, 섹션 제목·버튼, window 최대 스크롤·비율 | 소비 데이터 텍스트는 마스킹하고 사진·민감한 DOM 속성만 전체 차단. 내부 스크롤 영역은 window 스크롤맵 해석에서 제외 |

마스킹 정책:

- 기본 텍스트·입력값 마스킹. `data-analytics-public`으로 표시한 고정 안내·필드 제목·선택 메뉴·버튼 문구와 프로필 닉네임은 공개한다.
- 리포트의 고정 섹션 제목·설명은 공개한다. 소비 데이터 본문의 카드·목록·차트 구조는 남기고, 가게명·금액·동네·소비 내역 텍스트는 기본 마스킹한다.
- 장식용 아이콘은 보존한다. 차트의 막대 높이·색·배치와 항목 수는 재생에 남을 수 있으며, 수치 원문과 사용자 이미지는 가린다.
- 금액·메모의 빈 입력 안내는 공개 문구로 분리한다. 실제 input/textarea와 입력값은 계속 차단한다.
- 프로필 아바타는 코드에 포함된 고정 이미지·배경색을 공개하며, 사용자 사진 등 나머지 이미지는 차단한다. 마이페이지는 Replay 대상 경로에 추가하지 않는다.
- 명시적으로 공개한 고정 프로필 img를 제외한 img/video/audio/canvas/iframe/object/embed/svg image와 배경 URL 요소 차단.
- `data-mp-mask`·`data-analytics-private`는 전체 차단 대신 기본 텍스트 마스킹으로 배치를 보존한다. 공개 텍스트는 검토한 고정 문구에만 표시한다.
- `data-mp-block`·`data-analytics-block`·지도 `.gm-style` 영역은 하위 DOM까지 차단한다. 비공개 값을 HTML 속성에 넣은 요소는 텍스트 마스킹만으로 보호할 수 없으므로 전체 차단한다.
- 공개 표식이 있는 form은 고정 접근성 이름만 허용하며, 자식 텍스트를 일괄 공개하지 않는다. 선택한 가게명·주소와 입력값은 계속 숨긴다.
- aria-label/title/링크는 공개 조작부를 제외하고 전체 차단. 텍스트 마스킹만으로 HTML 속성이 제거된다고 가정하지 않는다.
- 콘솔·네트워크·Canvas·글꼴·인라인 이미지·iframe·원격 설정·서버 녹화 트리거 수집 비활성.
- 히트맵은 SDK의 `$mp_click`, `$mp_rage_click`, `$mp_dead_click`, `$mp_web_page_view`, `$mp_page_leave`를 별도로 정제한다.
  클릭은 고정 조작 ID만 허용하며 텍스트·class·href·자유 DOM 속성을 버린다. 페이지 URL은 허용된 고정 origin/path로 재구성한다.
  이 SDK 이벤트들을 서비스 행동 이벤트·화면 조회 KPI에 합산하지 않는다.

검증한 범위:

- 실제 설치 SDK로 오프라인 DOM 스냅샷과 Replay 전송 본문을 생성했다. FullSnapshot이 실제 존재하고
  공개 안내·저장 버튼과 카드·목록·아이콘 구조는 남으며, 가짜 사진 URL·입력·지도 위치·상점·금액·접근성 속성·배경 이미지 정보가 제거되는지 검사한다.
- 실제 SDK가 생성한 클릭 이벤트를 최종 전송 hook에 통과시켜 고정 ID·좌표가 남고 자유 텍스트가 제거되는지 검사한다.
- 샘플링·식별 전 비활성·경로 변경 전 중단·계정 교체·네이티브 가림·로그아웃·최대 스크롤 계산과
  SDK 오류가 페이지 이동을 막지 않는지 검사한다.
- 메모리 전용 인스턴스 구성과 일반 이벤트/Replay 인스턴스의 계정 식별·초기화 분리를 검사한다.

운영 활성화 전 남은 검증:

- [ ] 새 웹 배포와 새 iOS 앱으로 실제 Mixpanel Replay 재생·히트맵 생성 확인
- [ ] iOS 터치 좌표·뷰포트·Safe Area와 리포트 스크롤 깊이 대조
- [ ] 실제 지도·기록·스티커·리포트 전체 UI에서 비공개 DOM·속성·URL 누출이 없는지 확인
- [ ] 녹화 중 로그인/검색으로 이동·새로고침·브라우저 뒤로 가기·강제 종료 후 재실행에서 비대상 녹화가 없는지 확인
- [ ] 계정 A→B, 앱 백그라운드·카메라 왕복에서 녹화 경계 및 계정 분리 확인

오프라인 fixture 검사는 운영 화면 전체의 재생 품질·서버 수신·모바일 브라우저 동작을 보증하지 않는다.
위 확인이 끝날 때까지 활성화 변수와 비율을 변경하지 않는다.

근거: [Mixpanel Replay 설정](https://docs.mixpanel.com/docs/tracking-methods/sdks/javascript/javascript-replay),
[Replay 개인정보 제어](https://docs.mixpanel.com/docs/session-replay/session-replay-privacy-controls),
[히트맵 범위와 스크롤 제약](https://docs.mixpanel.com/docs/session-replay/heatmaps).

## 유입 경로 추적

웹과 설치된 iOS 앱의 직접 유입은 GA/Firebase에서만 수집한다. Mixpanel에는 유입 이벤트와 캠페인 속성을 보내지 않는다.
운영 환경의 수집 정책을 그대로 적용하며
Android·개발·preview에서는 수집하지 않는다. 자유 UTM·referrer·원본 URL을 저장하거나 전송하지 않는다.

### 캠페인 코드 규칙

`packages/shared/src/analytics/campaign.ts`에 등록한 세 값의 정확한 조합만 허용한다.
새 캠페인은 이 목록과 테스트를 갱신한 뒤 배포한다. 날짜·닉네임·이메일·공유 토큰·검색어를 코드로 사용하지 않는다.

| 용도 | utm_source | utm_medium | utm_campaign |
| --- | --- | --- | --- |
| 인스타그램 프로필 | instagram | social | instagram_profile |
| 인스타그램 스토리 | instagram | social | instagram_story |
| 카카오 취향카드 공유 | kakao | share | kakao_taste_card |
| 오프라인 QR 포스터 | qr | offline | qr_poster |
| 기타 제휴·외부 링크 | external | referral | external_link |

이 세 필드가 모두 필요하다. 조합이 틀리거나 중복 UTM, `utm_content`·`utm_term`·`utm_id` 등
미지원 UTM이 있으면 캠페인 전체를 거부한다. 알려지지 않은 외부 유입을 임의로 external로 분류하지 않는다.
태깅하지 않은 방문은 이 수동 캠페인 경로에서 미분류 상태로 둔다.

링크 생성:

```bash
pnpm analytics:links instagram_profile
pnpm analytics:links qr_poster 실제_App_Store_provider_token
```

두 번째 명령의 provider token은 App Store Connect에서 발급한 숫자 값으로 바꾼다.
토큰이 없으면 웹 링크와 설치된 앱 링크만 출력하며 App Store 캠페인 링크를 임의로 만들지 않는다.
출력의 `web`은 배포할 웹 링크, `installed_ios`는 앱이 이미 설치된 사용자 전용이다.
카카오 취향카드 공유 링크에는 고정된 `kakao_taste_card` 조합을 자동으로 붙인다.
공유 URL의 토큰은 화면 접근에만 사용하며 Analytics payload로 전달하지 않는다.

### 수집 경로와 유지 범위

- 웹 진입 시 SDK 초기화 **전** UTM을 검사하고 주소의 모든 `utm_*`와 광고 클릭 ID를 지운다.
  기능 query·hash·history state는 유지한다. 주소 정리에 실패하면 분석 SDK 초기화를 중단한다.
- 유효한 진입만 공통 내부 이벤트 `campaign_opened`를 GA의 `campaign_details`로 문서당 1회 전송한다. SPA 화면 전환·리렌더로 반복하지 않는다.
- Mixpanel 어댑터와 최종 전송 hook에서 `campaign_opened`를 차단한다. 후속 행동에 출처 속성을 붙이지 않으며 저장소·SDK에 남은 `attribution_*` 속성도 최종 허용 목록에서 제거한다.
- GA 웹 태그의 최초 설정에는 검증된 campaign_source/campaign_medium/campaign_name만 넣고,
  공통 유입 이벤트는 `campaign_details`로 매핑한다. 원본 페이지 URL 대신 고정 origin을 유지한다.
- iOS는 `chapchap://campaign?utm_source=...&utm_medium=...&utm_campaign=...`를 cold/warm 진입에서
  처리하고 기존 메인 WebView로 연결한다. Firebase는 앱 루트에서 campaign_details를 즉시 수신하고,
  GA 전용 이벤트는 Mixpanel용 웹 준비 큐에 넣지 않으며 웹에서 Firebase로 되돌려 중복 전송하지 않는다.
  OAuth callback과 기존 촬영·확인 딥링크는 기존 처리 경로를 유지한다.
- 웹의 검증된 캠페인 컨텍스트는 GA 초기 설정용으로 메모리에만 유지한다. 로그아웃 시 정리하며 사용자 프로필에 저장하지 않는다.
  유입 후 가입·기록 완료는 GA 자체의 세션/기여 분석과 퍼널에서 확인한다. 전체 페이지 인증 리다이렉트를 거친 연결은 배포 후 검증해야 한다. 임의의 장기 attribution window를 추가하지 않는다.

### 설치 전후 유입 연결 검토 결과

현재 외부 딥링크 서비스는 사용하지 않는 것으로 확인했다.

| 흐름 | 현재 범위 |
| --- | --- |
| 링크 → 웹 방문 → 같은 문서의 행동 | 구현 |
| 캠페인 scheme 링크 → 이미 설치된 iOS 앱 실행 | 구현. 새 앱 설치와 cold/warm 실기기 검증 필요 |
| 캠페인 링크 → App Store 다운로드 집계 | provider token을 받는 링크 생성 명령 구현. 실제 token·배포된 스토어 앱·App Store Connect 수신 검증 필요 |
| 웹 클릭 → App Store 설치 → 첫 앱 실행의 사용자별 연결 | **미구현:** 외부 deferred deep link 서비스 또는 별도 서버 연동 필요 |
| HTTPS Universal Link로 설치된 앱 자동 실행 | **미구현:** Associated Domains·AASA·도메인 배포 설정 필요. 현재 scheme 링크와 혼동하지 않는다 |

App Store 캠페인 링크는 다운로드 집계용이며 앱에 UTM을 넘겨주거나 Mixpanel 사용자 ID와 자동으로 연결하지 않는다.
스토어를 거친 설치를 직접 링크 유입으로 추정하지 않는다. 클립보드 읽기·기기 지문 매칭도 추가하지 않는다.
Firebase Dynamic Links는 2025-08-25 종료된 서비스이므로 새 의존성으로 추가하지 않는다.

운영 확인 TODO:

- [ ] 새 웹·iOS 배포 후 유효한 캠페인 링크별 GA campaign_details 수신 및 Mixpanel 미전송 확인
- [ ] 자유 텍스트·중복 UTM·미지원 필드·광고 클릭 ID가 최종 payload에 없는지 확인
- [ ] iOS cold/warm 링크 및 OAuth·기존 딥링크 회귀 확인
- [ ] App Store Connect에서 실제 provider token 확보 후 생성 링크와 다운로드 집계 확인
- [ ] 설치 후 첫 실행까지 자동 연결이 필요하면 서비스·서버 연동 방식을 선택해 별도 구현

근거: [GA 캠페인 설정](https://developers.google.com/analytics/devguides/collection/ga4/reference/config),
[App Store 캠페인 링크](https://developer.apple.com/help/app-store-connect-analytics/acquisition/campaign-links),
[Firebase Dynamic Links 종료 안내](https://firebase.google.com/support/dynamic-links-faq?hl=en).
