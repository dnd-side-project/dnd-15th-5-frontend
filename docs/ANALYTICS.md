# Analytics

GA는 유입·성장·참여·사용 환경, Mixpanel은 기록 퍼널·상세 행동·UX를 담당한다.
수집 대상은 운영 웹·iOS이며 Android는 제외한다. 유입 정보는 GA에만 전송한다.

## 남은 작업

2026-11-29 기준. 로컬 수신 확인과 운영 검증을 구분한다.

- [x] GitHub variable `VITE_GA_MEASUREMENT_ID` 등록
- [ ] 변경된 웹 배포·iOS Release 설치 및 이벤트 확인
- [ ] 실제 저장·조회 이벤트 수신, 화면 중복·누락, 웹/앱 이중 집계 확인
- [ ] 실기기 기록 시간·로그아웃/계정 변경·캠페인→가입/저장 연결 확인
- [ ] GA `app_update`·기기 모델·앱 버전·지역 보고서 확인
- [ ] iOS Replay 터치·스크롤·마스킹·계정 분리 검증 후 10% 활성화
- [ ] Mixpanel 차트·핵심 퍼널 구성, GA 보고서 수치 검증
- [ ] GA 테스트 기기 데이터·Mixpanel Replay 원본 삭제

로컬에서 Firebase 자동 이벤트 3종(`first_open`, `session_start`, `user_engagement`)과
Mixpanel 로그인·화면·기록 단계·선택·취소, Replay 재생·입력값 마스킹을 확인했다.
운영 전체 흐름은 미검증이다. 임시 검증 서버와 디버그 실행은 종료했다.
Mixpanel 테스트 이벤트 52개는 2026-11-29 삭제 요청을 등록했으며 7일 후 영구 삭제된다.

## 측정 기준

| 항목 | 기준 |
| --- | --- |
| 주간 | 한국 시간 월요일 00:00~다음 월요일 00:00 직전 |
| NSM 후보 | 주간 신규 기록 2건 이상 사용자 수. 최종 지표 확정 필요 |
| 첫 기록 완료율 | 가입 후 24시간 내 첫 저장 사용자 / 24시간 관찰을 마친 가입자 |
| 기록 완료율 | 시작한 고유 `record_session_id` 중 같은 ID로 완료한 시도 수 / 전체 시작 시도 수 |
| 기록 시간 | 촬영·검색·처리 포함, inactive/background·문서 숨김 제외 |
| 과거 기록 | 한국 시간 기준 오늘보다 이전 날짜. 당일 기록·저장 직후 자동 노출 제외 |
| 리텐션 | 첫 사용일 D0 기준 정확히 D1·D7·D30일째 복귀 |
| DAU·WAU·MAU | 해당 기간의 고유 활성 사용자. 일별 수 합산 금지 |
| 콘텐츠 조회 | 로딩 후 실제 노출 시 진입당 1회 |
| 화면 조회 | 독립 화면·바텀시트·기록 단계 전환. 입력 변경·오류·토스트·단순 앱 복귀 제외 |

**보류:** 과거 기록 재조회율·리포트 조회율의 분모와 집계 대상.

## 환경 설정과 전송 경로

개발·preview·로컬은 기본 수집 비활성이다. 환경 변수 변경은 재빌드·배포가 필요하다.

| 설정 | 용도 |
| --- | --- |
| `VITE_ANALYTICS_ENABLED` | main production 빌드에서만 true |
| `VITE_GA_MEASUREMENT_ID` | GitHub variable, 일반 웹 GA 스트림 |
| `VITE_MIXPANEL_PROJECT_TOKEN` | GitHub secret, Mixpanel 연결 |
| `VITE_MIXPANEL_REPLAY_ENABLED` | 기본 false, 실기기 검증 후 true |
| `VITE_MIXPANEL_SESSION_REPLAY_PERCENT` | 기본 0, 활성화 시 10 |
| `GOOGLE_SERVICES_PLIST` | EAS production File 환경변수. 설정 파일 커밋 금지 |
| iOS production | `EXPO_PUBLIC_APP_ENV=production`, `EXPO_PUBLIC_FIREBASE_ANALYTICS_ENABLED=true`, `FIREBASE_BUILD_PLATFORM=ios`, `EXPO_PUBLIC_WEB_URL=https://chapchap.kr/` |

- Firebase: `chapchap-c674a`, iOS 번들 `kr.chapchap.app`
- GA4 속성: `566074194`, iOS 스트림 `16428263387`, 웹 스트림 `16428333505`
- Mixpanel: 프로젝트 `4064340`, 뷰 `4560790`

일반 웹은 Google 태그, 앱은 Firebase 브릿지로 전송한다. WebView에는 웹 태그를 설치하지 않는다.
웹·iOS의 SDK와 브릿지는 함께 배포해야 한다. 웹 태그 자동 Page View와 향상된 측정은 비활성이다.

## 이벤트와 사용자 속성

계약·허용 코드: [공통 Analytics](../packages/shared/src/analytics/index.ts).
웹은 `shared/lib/analytics`, 네이티브는 `trackNativeAnalyticsEvent`를 사용한다.
기록 이벤트는 기록 세션 모듈을 통해 처리한다.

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

GA에는 `signup_completed`→`sign_up`, `share_clicked`→`share`,
`screen_view`→웹 `page_view`/앱 `screen_view`, `login`, `record_completed`, `report_viewed`를 전달한다.
캠페인은 별도 `campaign_details`로 전송하고 나머지 상세 행동은 Mixpanel에만 보낸다.
Firebase 자동 이벤트는 같은 이름으로 수동 생성하지 않는다.

### 행동 이벤트의 발생 기준

- 기록 진입 시 세션을 생성하고 촬영·검색 왕복·저장 재시도에도 같은 ID를 유지한다. 종료 후 재진입은 새 시도다.
- `record_completed`는 신규 생성 API 성공 시 1회. 수정·버튼 클릭·성공 화면 진입으로 대체하지 않는다.
- `record_cancelled`는 전체 기록 종료 확인 시에만 전송한다. 강제 종료·부분 취소를 전체 취소로 추정하지 않는다.
- 기록·단골·리포트·취향카드는 실제 보이는 콘텐츠만 집계한다. 로딩·오류·숨김 사본·재노출은 제외한다.
- `report_viewed`의 서버 기록 수가 없으면 0으로 대체하지 않는다.
- `share_clicked`는 공유 메뉴 버튼 클릭이며 공유 완료나 다운로드 성공이 아니다.

가입·로그인 성공은 서버 사용자 ID 식별 후 1회 전송한다. 세션 복원·토큰 갱신은 제외한다.
로그아웃·인증 만료·계정 교체 시 이전 식별자와 캐시를 정리하고 SDK 초기화 실패 시 수집을 중단한다.

| 사용자 속성 | 출처 / 제한 |
| --- | --- |
| `user_id` | 서버 ID를 SDK 식별 API로 연결 |
| `signup_date` | 신규 가입 성공 시 UTC 날짜. 기존 가입일은 서버 필드 필요 |
| `has_report` | 신규 가입 false, 유효한 서버 `reportId` 확인 시 true |
| `total_record_count` | 서버 전체 누적 건수 필드가 없어 보류 |

## 화면 이름

[Figma](https://www.figma.com/design/Xs5y7yBsOeguEwnwuWVGBJ?node-id=1-2) 이름을 사용한다.
공통 정의는 [ANALYTICS_SCREEN_NAMES](../packages/shared/src/analytics/contracts/constants.ts)에서 관리한다.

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

아래는 Figma 프레임 이름이 없는 구현 화면의 보조 이름이다.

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

`REC_Form_Filled`, `REC_Choose Sticker_Selected` 등 입력·선택 상태는 별도 화면 조회를 보내지 않는다.
현재 별도 방식 선택 화면이 없어 `REC_Method`도 전송하지 않는다.
기록 장소 검색은 `REC_PlaceSearch_01`, 지도 검색은 `MAP_Search_01`로 구분한다.

## 유입 경로

[캠페인 허용 목록](../packages/shared/src/analytics/campaign/campaignRules.ts)의 정확한 조합만 GA로 전달한다.
중복·미지원 UTM은 거부하며 SDK 초기화 전 UTM·광고 클릭 ID를 주소에서 제거한다.

접속 환경은 GA 웹/iOS 스트림으로 구분한다. iOS 앱 실행을 별도 유입 채널로 섞지 않는다.

| 유입 경로 | 판단 기준 |
| --- | --- |
| 인스타그램·QR·카카오·기타 외부 링크 | 아래 허용 UTM 조합 |
| 구글 검색 | `google.com`·`google.co.kr` 및 www 호스트의 검색 referrer → `google / organic` |
| 네이버 검색 | `search.naver.com`·`m.search.naver.com` referrer → `naver / organic` |
| 직접·미분류 | UTM·확인 가능한 검색 referrer가 없는 방문. 숨겨진 출처를 추정하지 않음 |

UTM이 있으면 검색 referrer보다 우선한다. 광고 클릭 ID가 있는 방문은 자연 검색으로 분류하지 않는다.
검색 referrer는 고정 도메인으로 치환하며 검색어·경로·query·hash는 GA와 Mixpanel에 전송하지 않는다.
등록되지 않은 referrer와 WebView 내부 이동을 검색 유입으로 분류하지 않는다.

| 용도 | utm_source | utm_medium | utm_campaign |
| --- | --- | --- | --- |
| 인스타그램 프로필 | instagram | social | instagram_profile |
| 인스타그램 스토리 | instagram | social | instagram_story |
| 카카오 취향카드 공유 | kakao | share | kakao_taste_card |
| 오프라인 QR 포스터 | qr | offline | qr_poster |
| 기타 제휴·외부 링크 | external | referral | external_link |

```bash
pnpm analytics:links instagram_profile
pnpm analytics:links qr_poster 실제_App_Store_provider_token
```

웹 방문과 설치된 iOS 앱의 `chapchap://campaign` 직접 유입을 지원한다.
App Store 캠페인 링크는 다운로드 집계용이다. 실제 provider token과 집계 검증이 필요하다.
**미구현:** 설치 전 클릭→설치 후 첫 실행의 사용자별 연결, HTTPS Universal Link.
인증 리다이렉트 이후 가입·저장까지의 GA 연결은 검증이 남아 있다.

## Replay와 개인정보

초기 운영 비율은 **10%**, 현재 기본값은 비활성·0%다. SDK 초기화마다 표본을 추첨한다.
대상은 로그인 사용자의 `/home`, `/record`, `/report`, `/report/monthly-report`이며 query/hash가 있으면 제외한다.
경로·계정 변경, 로그아웃, 문서 숨김·네이티브 화면 이동 시 녹화를 중단한다.
네이티브 카메라·사진 라이브러리 자체는 웹 Replay에 포함되지 않는다.

사진 선택·영수증 인식 메뉴와 촬영 후 처리 화면의 고정 아이콘·안내·버튼은 공개한다.
원본 사진·생성한 사진 스티커·외부 오류 내용은 가린다.

- 영수증·사용자 사진·상세 위치·검색어·메모·이메일·인증 토큰·원본 오류는 분석 이벤트에 전송하지 않는다.
- 고정 문구·카테고리·기본 스티커·서비스 제공 캐릭터/장식/상태 이미지·버튼·프로필 닉네임/고정 아바타는 공개한다. 실제 입력값·소비 내역은 가린다.
- 홈·리포트의 안내·빈 상태·오류·필터·단위 문구는 공개한다. DB의 기록 수·방문 수·가게/동네명·인사이트는 별도 요소로 분리해 가리고, 수치는 접근성 라벨에 직접 보간하지 않는다.
- 지도·사용자 이미지·민감한 HTML 속성은 전체 차단하고 카드·목록·차트의 배치는 보존한다.
- 공개 표식은 하위에 상속될 수 있으므로 사용자 콘텐츠 컨테이너에 일괄 적용하지 않는다.
- 콘솔·네트워크·Canvas 녹화는 비활성이다. 히트맵에는 고정 조작 ID·좌표·허용 경로만 남긴다.
- 스크롤 깊이는 window 기준이다. 내부 스크롤 영역은 별도 검증이 필요하다.

## 대시보드

| 보고서 | 상태 |
| --- | --- |
| [Mixpanel 운영 지표](https://mixpanel.com/project/4064340/view/4560790/app/boards#id=11676770) | 기준 안내 카드만 저장. 차트·퍼널 미구성 |
| [GA 성장·화면·유입](https://analytics.google.com/analytics/web/#/analysis/a417600210p566074194/edit/EV_OUk0qS_C5CjYcPdPrpg) | 탐색 저장, 수치 검증 미완료. 참여 시간은 현재 세션당 평균 |
| [GA 사용자당 평균 참여 시간](https://analytics.google.com/analytics/web/#/a417600210p566074194/reports/explorer?params=_u..nav%3Dmaui&r=16436122318) | 라이브러리에 저장. 활성 사용자당 평균 참여 시간·활성 사용자·조회수, 화면 이름 기준. 합계는 전체 기간 평균 |
| [GA 리텐션](https://analytics.google.com/analytics/web/#/analysis/a417600210p566074194/edit/TbKCoj1dQlql7QIrGKl3Gw) | 일별 일반 코호트 저장. 조회 기간 갱신·수치 검증 필요 |

Mixpanel 퍼널:

- 가입 → 첫 기록 완료
- 기록 시작 → 방식 선택 → 스티커 선택 → 기록 완료
- 기록 완료 → 과거 기록 재조회 → 추가 기록 완료
