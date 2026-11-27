# Analytics

## 현재 적용 범위

UT 전용 이벤트·화면 코드·미션·체류시간·재시도 계측은 제거했다. 공통 이벤트 계약,
Mixpanel 초기화·사용자 식별, 네이티브에서 WebView로 전달하는 경로를 제공한다.
기존 UT 프로젝트의 과거 데이터나 대시보드는 삭제하지 않는다.

가입·로그인 성공, 사용자 식별·로그아웃 초기화, 웹·iOS 화면 조회를 연결했다.
Firebase/GA4 SDK·설정·브릿지와 기록·조회·공유 행동 이벤트를 연결했다. 외부 유입 추적과 대시보드 구성은 후속 작업이다.
운영 Firebase 프로젝트 `chapchap-c674a`의 iOS 앱 설정 파일을 확인했다.
GA4 속성 `chapchap`(566074194)과 iOS 앱 스트림(16428263387)의 연결을 콘솔에서 확인했다.
Android Analytics는 적용 범위에서 제외한다. iOS 실제 수신 검증은 아직 완료하지 않았다.
화면 조회는 실제 화면·시트·기록 단계에서, 행동 이벤트는 사용자 동작·서버 저장 성공·콘텐츠 실제 노출 시점에서 전송한다.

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
- 네이티브는 `trackNativeAnalyticsEvent`를 사용한다. 준비 신호 이후 메인 WebView로 전달하고,
  전달 전후 동일한 계약으로 검증한다. 대기 큐는 최신 100건으로 제한한다.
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
VITE_MIXPANEL_SESSION_REPLAY_PERCENT=0
```

운영 배포 환경에서만 수집한다. 개발·스테이징용 분석 프로젝트는 만들지 않는다.
`production` 모드의 프로덕션 빌드, `VITE_ANALYTICS_ENABLED=true`, 운영 토큰이 모두 필요하다.
main 운영 배포 워크플로에서만 수집 플래그를 true로 주입하며 다른 브랜치의 수동 배포는 false다.
로컬·테스트·미리보기 환경에서는 false를 유지한다. 토큰만 있으면 초기화하지 않는다.
운영 빌드 산출물을 로컬에서 실행해도 localhost·루프백·사설 IP에서는 SDK를 초기화하지 않는다.
환경 변수는 빌드 시 적용된다. 이 변경을 반영한 배포가 완료되어야 새 설정이 적용된다.
새 앱은 WebView에 수집 환경을 주입하므로 개발·preview 앱이 운영 웹을 열어도 웹 SDK가 수집하지 않는다.
환경 주입 기능이 없는 이전 앱은 기존 운영 웹 정책을 유지한다.

기본 속성은 `app`(web/mobile), `analytics_environment`, 익명 `device_id`다.
WebView 여부를 확인해 앱 내 웹 이벤트도 mobile로 구분한다.
UT 저장소와 분리된 SDK 저장소를 사용하며 로그인 시 서버 ID로 다시 연결한다.

이벤트별 허용 속성·필수값·코드를 타입과 런타임에서 검사한다. 추가 속성, 자유 입력,
알 수 없는 이벤트·코드, 음수·무한대·NaN은 전송하지 않는다. 식별값에는 이름·이메일·전화번호·토큰을 사용하지 않는다.
기록 세션 ID는 사용자 데이터와 무관하게 만든 UUID v4다.
사용자 프로필은 `signup_date`(YYYY-MM-DD), `total_record_count`(0 이상 정수),
`has_report`만 허용하며 user_id는 별도 식별 API로 연결한다.

Autocapture와 자동 Page View는 비활성화한다. URL·referrer·자동 UTM 수집은 차단하며
유입 추적은 검증된 캠페인 코드를 연결하는 후속 작업에서 구성한다.
SDK 오류 원문은 서비스 오류나 로그로 전파하지 않는다.

Replay는 기본 0%이며 입력·텍스트를 모두 마스킹한다. 기존 `data-mp-mask`,
`data-mp-block`, `data-analytics-id`는 후속 검증에 활용하도록 유지한다.
이미지 차단·지도 Canvas·DOM 속성·화면 URL 등 전체 수집 범위를 실기기에서 확인하기 전에는
운영 Replay를 활성화하지 않는다. 동영상·Canvas·네트워크·콘솔은 수집하지 않는다.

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
| 네이티브 화면 | 메인 WebView 전달 시 Firebase 앱 스트림에 기록 | 설정된 운영 네이티브 SDK |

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
필요한 유입 추적은 검증된 캠페인 코드로 별도 연결한다.

## 운영 이벤트 계약

이벤트는 `snake_case`, 속성은 아래 허용 목록만 사용한다. 공통 모듈에 GA 전송과 이름 매핑을 연결했다.
아래 이벤트를 생성 기록·조회·공유 흐름에 연결했다.

| 이벤트 | 필수 속성 |
| --- | --- |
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

- 기록 소요 시간은 기록 시작부터 저장 성공까지 기록 흐름을 실제로 이용한 활성 시간을 합산한다.
  촬영·검색·이미지 처리 시간도 포함하고, 앱 백그라운드·문서 숨김 등 비활성 시간은 제외한다.
  웹과 네이티브를 오가는 구간도 동일한 기록 세션으로 유지하고 중복 합산하지 않는다.
- 화면 조회는 독립적인 화면·바텀시트·기록 단계 전환만 집계한다. 입력값 변경·오류·토스트는 제외한다.
- 리포트·취향카드 조회는 데이터 로딩 후 해당 콘텐츠가 실제 화면에 보일 때, 한 번의 진입당 1회 집계한다.
  같은 진입 중 재렌더링·데이터 재조회·스크롤에 따른 재노출로 중복 집계하지 않는다.
  화면을 떠났다가 새로 진입한 경우에는 다시 집계할 수 있다.

아래 표에서 확정한 항목은 위 기준을 적용한다. 나머지 제안과 확인 사항은 추가 확정 후 반영한다.

| 지표 | 제안 기준 / 확인 사항 |
| --- | --- |
| 북극성 지표 | 한국 시간 월요일~일요일 신규 저장 2건 이상 사용자 수. 서로 다른 2일을 뜻하는지 확인 |
| 첫 기록 완료율 | 가입 후 24시간 이내 첫 신규 저장 사용자 / 가입 후 24시간 관찰이 끝난 사용자 |
| 기록 완료율 | 완료 세션 / 시작 세션. 사람 기준 전환율과 구분 |
| 기록 소요 시간 | **확정:** 완료 세션에서 실제로 기록 흐름을 이용한 활성 시간 합계. 촬영·검색·이미지 처리 포함, 비활성 시간 제외 |
| 과거 기록 재조회율 | **확정:** 이전 날짜의 소비 기록을 상세에서 실제 조회한 사용자 / 기록 보유 사용자. 한국 시간 기준 오늘 기록·저장 직후 자동 노출 제외 |
| 리포트 조회율 | **조회 시점 확정:** 데이터 로딩 후 콘텐츠가 실제 보일 때 진입당 1회. 분모인 월별 리포트 제공 대상 데이터는 확인 필요 |
| D7 리텐션 | 첫 사용일 기준 7일째 재방문. 가입 기준 코호트와 구분 |
