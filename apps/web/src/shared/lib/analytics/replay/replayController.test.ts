/** @jest-environment-options {"url":"https://chapchap.kr/home"} */
import { NATIVE_ANALYTICS_VISIBILITY_EVENT } from '@chapchap/shared/analytics';

import { createReplayController } from './replayController';

const setup = (percent = 100, enabled = true) => {
  const adapter = { start: jest.fn(), stop: jest.fn(), setHeatmaps: jest.fn() };
  const controller = createReplayController(adapter, enabled, percent, () => 0.5);
  return { ...controller, adapter };
};

describe('대상 화면 Replay 수명', () => {
  beforeEach(() => {
    history.replaceState(null, '', '/home');
  });

  it('명시적 활성화·샘플링·사용자 식별이 모두 있어야 한 번 시작한다', () => {
    for (const controller of [setup(0), setup(10), setup(100, false)]) {
      controller.identify(123);
      expect(controller.adapter.start).not.toHaveBeenCalled();
    }
    const controller = setup();
    controller.update();
    expect(controller.adapter.start).not.toHaveBeenCalled();
    controller.identify(123);
    controller.update();
    controller.identify(123);
    expect(controller.adapter.start).toHaveBeenCalledTimes(1);
    controller.stop();
  });

  it('동기 경로 변경 전에 녹화를 멈추고 새 DOM 준비 후 대상에서만 재개한다', () => {
    const controller = setup();
    const uninstall = controller.install();
    controller.identify(123);
    controller.adapter.stop.mockImplementation(() => {
      expect(location.pathname).toBe('/home');
    });
    history.pushState(null, '', '/record?shop=123');
    expect(controller.adapter.stop).toHaveBeenCalledTimes(1);
    controller.update();
    expect(controller.adapter.start).toHaveBeenCalledTimes(1);
    controller.adapter.stop.mockReset();
    history.replaceState(null, '', '/record');
    expect(controller.adapter.start).toHaveBeenCalledTimes(1);
    controller.update();
    expect(controller.adapter.start).toHaveBeenCalledTimes(2);
    uninstall();
  });

  it('계정 전환·로그아웃·네이티브 촬영 화면 전환에서 세션을 끊는다', () => {
    const controller = setup();
    const uninstall = controller.install();
    controller.identify(123);
    controller.identify(456);
    expect(controller.adapter.stop).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_VISIBILITY_EVENT, { detail: false }));
    expect(controller.adapter.stop).toHaveBeenCalledTimes(2);
    controller.update();
    expect(controller.adapter.start).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_VISIBILITY_EVENT, { detail: true }));
    expect(controller.adapter.start).toHaveBeenCalledTimes(3);
    controller.identify(null);
    expect(controller.adapter.stop).toHaveBeenCalledTimes(3);
    uninstall();
  });

  it('페이지 이탈 전에 window 최대 스크롤을 고정 경로와 함께 전달한다', () => {
    const controller = setup();
    const uninstall = controller.install();
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 3000,
    });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
    controller.identify(123);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 1800 });
    window.dispatchEvent(new Event('scroll'));
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 200 });
    controller.stop();
    expect(controller.adapter.stop).toHaveBeenCalledWith(
      expect.objectContaining({
        $pathname: '/home',
        $max_scroll_view_depth: 2800,
        $max_scroll_percentage: 90,
        $scroll_height: 3000,
      })
    );
    controller.stop();
    expect(controller.adapter.stop).toHaveBeenCalledTimes(1);
    uninstall();
  });

  it('녹화 시작 오류 후 히트맵을 중단하고 서비스에 오류를 전파하지 않는다', () => {
    const controller = setup();
    controller.adapter.start.mockImplementation(() => {
      throw new Error('SDK');
    });
    controller.identify(123);
    expect(controller.adapter.setHeatmaps).toHaveBeenLastCalledWith(false);
  });
});
