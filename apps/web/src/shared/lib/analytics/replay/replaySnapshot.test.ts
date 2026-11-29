/** @jest-environment-options {"url":"https://chapchap.kr/record"} */
import { cleanup, render, screen } from '@testing-library/react';
import mixpanel from 'mixpanel-browser';
import { createElement } from 'react';

import { sanitizeMixpanelPayload } from '@/shared/lib/analytics/mixpanel/mixpanelPrivacy';
import { UnsavedChangesDialog } from '@/shared/ui/dialog';
import { StateView } from '@/shared/ui/state-view';

import { REPLAY_BLOCK_SELECTOR, REPLAY_UNMASK_TEXT_SELECTOR } from './replayPolicy';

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
    <p>PRIVATE_TEXT</p>
    <div role="alert" data-analytics-public data-analytics-private>
      <p>PRIVATE_CAMERA_ERROR</p><button data-analytics-public>촬영 다시 시도</button>
    </div>
    <form data-analytics-public aria-label="소비정보">
      <label>금액<span data-analytics-public aria-hidden="true">금액을 입력해주세요</span><input value="PRIVATE_INPUT"></label>
      <span data-analytics-public aria-hidden="true">기록을 남겨주세요</span><textarea>PRIVATE_MEMO</textarea>
      <button data-analytics-private aria-label="PRIVATE_DATE">PRIVATE_DATE</button>
      <div data-mp-mask class="preserved-selected-shop">PRIVATE_SELECTED_SHOP</div>
    </form>
    <section data-analytics-public><h1>공개 닉네임</h1><img data-analytics-public src="/fixed-profile-eyes.png"></section>
    <img src="https://example.com/PRIVATE_PHOTO.jpg">
    <div class="gm-style" data-coordinates="PRIVATE_LOCATION">map</div>
    <section data-analytics-private class="preserved-card-layout">
      <h2 data-analytics-public>이번달의 가게</h2>
      <img data-analytics-public src="/fixed-report-character.png">
      <span data-analytics-public>카페</span><span data-analytics-public>60%</span>
      <h2><span data-analytics-public>이번달 </span><span data-analytics-public>12</span><span data-analytics-public>개의 기록이 쌓이고 있어요</span></h2>
      <div class="preserved-item-layout"><span data-mp-mask>PRIVATE_STORE</span><span data-mp-mask>PRIVATE_AMOUNT</span></div>
    </section>
    <div data-analytics-block data-store="PRIVATE_ATTRIBUTE">hidden</div>
    <svg aria-hidden="true" class="preserved-icon"><path d="M0 0h4v4z"></path></svg>
    <button aria-label="PRIVATE_DATE">date</button>
    <div style="background-image:url(https://example.com/PRIVATE_BACKGROUND)"></div>
    <button data-analytics-public data-analytics-id="record.save">저장</button>
  </main>`;
  render(
    createElement(StateView, {
      variant: 'empty',
      headingAs: 'h2',
      title: '아직 기록이 없어요',
      description: '소비 기록을 작성해보세요.',
      actionLabel: '기록 작성',
      onAction: () => {},
    })
  );
  render(
    createElement(UnsavedChangesDialog, {
      title: '기록 작성을 그만둘까요?',
      description: '입력한 내용은 저장되지 않아요.',
      exitLabel: '나가기',
      continueLabel: '계속 작성하기',
      onExit: () => {},
      onContinue: () => {},
    })
  );
  await screen.findByRole('dialog', { name: '기록 작성을 그만둘까요?' });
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
      record_unmask_text_selector: REPLAY_UNMASK_TEXT_SELECTOR,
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
      .querySelector('button[data-analytics-id="record.save"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 120, clientY: 240 }));
    await new Promise((resolve) => setTimeout(resolve, 400));
    await instance.stop_session_recording();
    await new Promise((resolve) => setTimeout(resolve, 100));
    const events = bodies.flatMap((body) => JSON.parse(body));
    expect(events.some((event) => event.type === 2)).toBe(true);
    const snapshot = JSON.stringify(events);
    expect(snapshot).toContain('record.save');
    expect(snapshot).toContain('촬영 다시 시도');
    expect(snapshot).toContain('금액을 입력해주세요');
    expect(snapshot).toContain('기록을 남겨주세요');
    expect(snapshot).toContain('공개 닉네임');
    expect(snapshot).toContain('fixed-profile-eyes.png');
    expect(snapshot).toContain('이번달의 가게');
    expect(snapshot).toContain('fixed-report-character.png');
    expect(snapshot).toContain('카페');
    expect(snapshot).toContain('기록 작성을 그만둘까요?');
    expect(snapshot).toContain('입력한 내용은 저장되지 않아요.');
    expect(snapshot).toContain('계속 작성하기');
    expect(snapshot).toContain('아직 기록이 없어요');
    expect(snapshot).toContain('소비 기록을 작성해보세요.');
    expect(snapshot).toContain('기록 작성');
    expect(snapshot).toContain('개의 기록이 쌓이고 있어요');
    expect(snapshot).toContain('"textContent":"12"');
    expect(snapshot).toContain('60%');
    expect(snapshot).toContain('preserved-card-layout');
    expect(snapshot).toContain('preserved-item-layout');
    expect(snapshot).toContain('preserved-selected-shop');
    expect(snapshot).toContain('preserved-icon');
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
    cleanup();
    document.body.innerHTML = '';
  }
});
