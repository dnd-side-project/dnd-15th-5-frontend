import { getReplayPath, REPLAY_BLOCK_SELECTOR } from '@/shared/lib/analytics/replay/replayPolicy';

import { sanitizeMixpanelPayload } from './mixpanelPrivacy';

const secret = 'private@example.com';

describe('Mixpanel 최종 전송 경계', () => {
  it('SDK·저장소가 추가한 URL·PII를 버리고 계약 속성과 안전한 식별자만 남긴다', () => {
    expect(
      sanitizeMixpanelPayload({
        event: 'screen_view',
        properties: {
          screen_name: 'MAP_Main',
          distinct_id: '123',
          token: 'test-token',
          app: 'mobile',
          $current_url: `https://chapchap.kr/?email=${secret}`,
          $referrer: secret,
          email: secret,
          $os: secret,
          $browser: secret,
          $user_id: secret,
        },
      })
    ).toEqual({
      event: 'screen_view',
      properties: {
        screen_name: 'MAP_Main',
        distinct_id: '123',
        token: 'test-token',
        app: 'mobile',
      },
    });
  });

  it('알 수 없는 이벤트·코드·무한대와 자유 텍스트 identify를 차단한다', () => {
    expect(sanitizeMixpanelPayload({ event: 'ut_mission', properties: {} })).toBeNull();
    expect(
      sanitizeMixpanelPayload({ event: 'screen_view', properties: { screen_name: secret } })
    ).toBeNull();
    expect(
      sanitizeMixpanelPayload({ event: '$identify', properties: { distinct_id: secret } })
    ).toBeNull();
    expect(
      sanitizeMixpanelPayload({
        event: '$identify',
        properties: { distinct_id: '123', email: secret },
      })
    ).toEqual({ event: '$identify', properties: { distinct_id: '123' } });
    expect(
      sanitizeMixpanelPayload({
        event: 'app_opened',
        properties: { time: Infinity, email: secret },
      })
    ).toEqual({ event: 'app_opened', properties: {} });
  });

  it('허용된 버튼의 히트맵에서 DOM 텍스트·링크·동적 속성을 제거한다', () => {
    const payload = sanitizeMixpanelPayload({
      event: '$mp_click',
      properties: {
        $pathname: '/record',
        $captured_for_heatmap: true,
        $clientX: 100,
        $clientY: 200,
        $current_url: `https://chapchap.kr/?email=${secret}`,
        $el_text: secret,
        $elements: [
          { $tag_name: 'span', $nth_child: 1, $text: secret, '$attr-title': secret },
          {
            $tag_name: 'button',
            $nth_child: 2,
            '$attr-data-analytics-id': 'record.save',
            '$attr-aria-label': secret,
            classes: [secret],
          },
          { $tag_name: 'body', '$attr-data-user-id': secret },
        ],
      },
    });
    expect(payload?.properties).toEqual({
      $pathname: '/record',
      $captured_for_heatmap: true,
      $current_url: 'https://chapchap.kr/record',
      $clientX: 100,
      $clientY: 200,
      '$el_attr__data-analytics-id': 'record.save',
      $elements: [
        { $tag_name: 'span', $nth_child: 1 },
        { $tag_name: 'button', $nth_child: 2, '$attr-data-analytics-id': 'record.save' },
        { $tag_name: 'body' },
      ],
    });
    expect(JSON.stringify(payload)).not.toContain(secret);
  });

  it('알 수 없는 클릭·검색 URL·일반 Autocapture·잘못된 좌표를 수집하지 않는다', () => {
    for (const properties of [
      {
        $pathname: '/home',
        $captured_for_heatmap: true,
        $elements: [{ '$attr-data-analytics-id': secret }],
      },
      { $pathname: '/record?shop=123', $captured_for_heatmap: true },
      { $pathname: '/home', $captured_for_heatmap: false },
    ])
      expect(sanitizeMixpanelPayload({ event: '$mp_click', properties })).toBeNull();
    expect(
      sanitizeMixpanelPayload({
        event: '$mp_page_leave',
        properties: {
          $pathname: '/report',
          $captured_for_heatmap: true,
          $max_scroll_view_depth: 1500,
          $clientX: -1,
          $clientY: NaN,
        },
      })?.properties
    ).toEqual({
      $pathname: '/report',
      $current_url: 'https://chapchap.kr/report',
      $captured_for_heatmap: true,
      $max_scroll_view_depth: 1500,
    });
  });
});

describe('Replay 대상과 마스킹 정책', () => {
  it('운영의 고정 대상 경로만 허용하고 쿼리·공유 식별자·로그인·검색은 제외한다', () => {
    expect(getReplayPath('https://chapchap.kr/record')).toBe('/record');
    for (const url of [
      'https://chapchap.kr/login',
      'https://chapchap.kr/record?shop=12',
      'https://chapchap.kr/home#private',
      'https://chapchap.kr/report/123',
      'https://example.com/home',
      'https://chapchap.kr/search',
      'invalid',
    ])
      expect(getReplayPath(url)).toBeNull();
  });

  it('사진·지도·입력·민감한 속성은 차단하고 비공개 텍스트의 배치는 남긴다', () => {
    document.body.innerHTML = `<img src="private-photo"><input value="private"><div class="gm-style"><span>map</span></div><button aria-label="private">date</button><div data-analytics-private>report<span data-mp-mask>amount</span></div><div data-analytics-block data-store="private">hidden</div><div style="background-image:url(private)"></div><button data-analytics-public data-analytics-id="record.save">저장</button>`;
    const blocked = Array.from(document.querySelectorAll(REPLAY_BLOCK_SELECTOR));
    expect(blocked).toHaveLength(6);
    expect(blocked.some((node) => node.hasAttribute('data-analytics-public'))).toBe(false);
    expect(blocked.some((node) => node.hasAttribute('data-analytics-private'))).toBe(false);
    expect(blocked.some((node) => node.hasAttribute('data-mp-mask'))).toBe(false);
    document.body.innerHTML = '';
  });
});
