/** @jest-environment-options {"url":"https://chapchap.kr/record"} */
import mixpanel from 'mixpanel-browser';

import { sanitizeMixpanelPayload } from './mixpanelPrivacy';
import { REPLAY_BLOCK_SELECTOR } from './replayPolicy';

/** 실제 SDK의 rrweb 스냅샷과 전송 본문을 사용하되 모든 네트워크는 가짜 응답으로 대체한다. */
it('실제 Replay 스냅샷에 사진 URL·입력·소비 내역·지도·접근성 개인정보가 남지 않는다', async () => {
  const bodies: string[] = [];
  const clicks: Record<string, unknown>[] = [];
  const fetchMock = jest.fn(async (_url: unknown, options?: RequestInit) => {
    if (typeof options?.body === 'string') bodies.push(options.body);
    return { status: 200, headers: { get: () => null }, json: async () => ({ status: 1 }) };
  });
  const oldFetch = window.fetch;
  window.fetch = fetchMock as unknown as typeof fetch;
  const xhr = jest.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(() => {});
  document.body.innerHTML = `<main>
    <p>PRIVATE_TEXT</p><input value="PRIVATE_INPUT">
    <img src="https://example.com/PRIVATE_PHOTO.jpg">
    <div class="gm-style" data-coordinates="PRIVATE_LOCATION">map</div>
    <div data-analytics-private data-store="PRIVATE_STORE">PRIVATE_AMOUNT</div>
    <button aria-label="PRIVATE_DATE">date</button>
    <div style="background-image:url(https://example.com/PRIVATE_BACKGROUND)"></div>
    <button data-analytics-public data-analytics-id="record.save">저장</button>
  </main>`;
  // NOTE: 테스트 인스턴스는 기존 브라우저 세션이나 저장소를 읽지 않는다.
  const instance = mixpanel.init(
    'offline-replay-fixture',
    {
      disable_persistence: true,
      batch_requests: false,
      autocapture: {
        click: false,
        input: false,
        pageview: false,
        scroll: false,
        submit: false,
        rage_click: false,
        dead_click: false,
        capture_text_content: false,
        capture_extra_attrs: ['data-analytics-id'],
      },
      record_heatmap_data: true,
      hooks: {
        before_send_events: (payload) => {
          const safe = sanitizeMixpanelPayload(payload);
          if (safe?.event === '$mp_click') clicks.push(safe.properties);
          return null;
        },
      },
      remote_settings_mode: 'disabled',
      record_sessions_percent: 0,
      record_block_selector: REPLAY_BLOCK_SELECTOR,
      record_mask_all_text: true,
      record_unmask_text_selector: '[data-analytics-public]',
      record_mask_all_inputs: true,
      record_canvas: false,
      record_console: false,
      record_network: false,
      record_collect_fonts: false,
      record_inline_images: false,
      record_min_ms: 0,
    },
    'offlineReplayFixture'
  );
  try {
    instance.identify('123');
    await instance.start_session_recording();
    document
      .querySelector('button[data-analytics-public]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 120, clientY: 240 }));
    await new Promise((resolve) => setTimeout(resolve, 400));
    await instance.stop_session_recording();
    await new Promise((resolve) => setTimeout(resolve, 100));
    const events = bodies.flatMap((body) => JSON.parse(body));
    expect(events.some((event) => event.type === 2)).toBe(true);
    const snapshot = JSON.stringify(events);
    expect(snapshot).toContain('record.save');
    expect(snapshot).not.toContain('PRIVATE_');
    expect(clicks).toEqual([
      expect.objectContaining({
        '$el_attr__data-analytics-id': 'record.save',
        $clientX: 120,
        $clientY: 240,
        $captured_for_heatmap: true,
      }),
    ]);
    expect(JSON.stringify(clicks)).not.toContain('PRIVATE_');
  } finally {
    await instance.stop_session_recording();
    instance.set_config({ record_heatmap_data: false, autocapture: false });
    window.fetch = oldFetch;
    xhr.mockRestore();
    document.body.innerHTML = '';
  }
});
