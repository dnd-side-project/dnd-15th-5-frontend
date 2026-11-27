# Analytics

## 현재 적용 범위

UT 전용 이벤트·화면 코드·미션·체류시간·재시도 계측은 제거했다. 공통 이벤트 계약,
Mixpanel 초기화·사용자 식별, 네이티브에서 WebView로 전달하는 경로를 제공한다.
기존 UT 프로젝트의 과거 데이터나 대시보드는 삭제하지 않는다.

운영 이벤트의 실제 화면·기록 흐름 연결, 사용자 속성의 서버 데이터 연결,
Firebase/GA4 연동, 외부 유입 추적과 대시보드 구성은 후속 작업이다.
이 단계에서는 라우트 이동이나 기록 저장만으로 새 이벤트가 자동 발생하지 않는다.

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
VITE_MIXPANEL_PROJECT_TOKEN=
VITE_MIXPANEL_SESSION_REPLAY_PERCENT=0
```

운영 배포 환경에서만 수집한다. 개발·스테이징용 분석 프로젝트는 만들지 않는다.
`production` 모드의 프로덕션 빌드, `VITE_ANALYTICS_ENABLED=true`, 운영 토큰이 모두 필요하다.
main 운영 배포 워크플로에서만 수집 플래그를 true로 주입하며 다른 브랜치의 수동 배포는 false다.
로컬·테스트·미리보기 환경에서는 false를 유지한다. 토큰만 있으면 초기화하지 않는다.
운영 빌드 산출물을 로컬에서 실행해도 localhost·루프백·사설 IP에서는 SDK를 초기화하지 않는다.
환경 변수는 빌드 시 적용된다. 이 변경을 반영한 배포가 완료되어야 새 설정이 적용된다.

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

## 운영 이벤트 계약

이벤트는 `snake_case`, 속성은 아래 허용 목록만 사용한다. GA 전송과 이름 매핑은 아직 연결하지 않았다.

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
| taste_card_viewed | taste_type — 서버 코드 확정 전까지 검증 단계에서 차단 |
| share_clicked | content_type |

- `method`: manual / receipt
- `sticker_type`: basic / custom
- `step`: method / sticker / camera / crop / processing / form / place_search / receipt_confirm
- `screen_name`: 공유 `ANALYTICS_SCREEN_NAMES`의 Figma 프레임 이름만 사용
- `error_type`: network / timeout / validation / unauthorized / upload / server / unknown
- `entry_source`: map / history / favorite_list / report / after_save
- `content_type`: report / taste_card / record
- `category`: 공유 `SPENDING_CATEGORIES`의 코드만 사용
- `report_month`: YYYY-MM, `record_count`: 0 이상 정수, `duration_sec`: 0 이상 유한한 초 단위 수

현재 기록 흐름을 바탕으로 둔 코드이며 후속 연결 시 실제 상태와 대응을 확인한다.
취향 유형의 자유 텍스트를 임시 전송하지 않는다. 서버 유형 코드가 확정되면 타입·검증·테스트를 함께 확장한다.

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
01/02가 실제 앱의 어떤 화면인지 화면 계측 단계에서 확인한다.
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
- 가입일·누적 기록 수·리포트 제공 여부는 서버 기준으로 연결한다.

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
| 과거 기록 재조회율 | 기록 보유 사용자 중 사용자 선택으로 재조회한 사용자. 같은 날 기록·같은 세션 재조회 포함 여부 확인 |
| 리포트 조회율 | **조회 시점 확정:** 데이터 로딩 후 콘텐츠가 실제 보일 때 진입당 1회. 분모인 월별 리포트 제공 대상 데이터는 확인 필요 |
| D7 리텐션 | 첫 사용일 기준 7일째 재방문. 가입 기준 코호트와 구분 |
