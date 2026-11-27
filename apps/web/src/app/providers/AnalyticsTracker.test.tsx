import { NATIVE_ANALYTICS_EVENT } from '@chapchap/shared/analytics';
import { act, render } from '@testing-library/react';

import { trackEvent, trackNativeEvent } from '@/shared/lib/analytics';
import { isNativeApp, notifyNative } from '@/shared/lib/bridge';

import AnalyticsTracker from './AnalyticsTracker';

jest.mock('@/shared/lib/analytics', () => ({
  ...jest.requireActual('@/shared/lib/analytics'),
  trackEvent: jest.fn(),
  trackNativeEvent: jest.fn(),
}));
jest.mock('@/shared/lib/bridge', () => ({
  isNativeApp: jest.fn(() => true),
  notifyNative: jest.fn(),
}));

describe('<AnalyticsTracker />', () => {
  beforeEach(() => jest.clearAllMocks());

  it('준비 신호를 보내고 검증된 운영 이벤트만 전달한다', () => {
    const { unmount } = render(<AnalyticsTracker />);
    expect(notifyNative).toHaveBeenCalledWith('analyticsReady', {});
    for (const detail of [
      { eventName: 'screen_view', properties: { screen_name: 'REC_ReceiptReview' } },
      { eventName: 'UT Task Completed' },
      { eventName: 'screen_view', properties: { screen_name: 'MAP_Main', email: 'private' } },
    ]) {
      act(() => window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_EVENT, { detail })));
    }
    expect(trackNativeEvent).toHaveBeenCalledTimes(1);
    expect(trackNativeEvent).toHaveBeenCalledWith({
      eventName: 'screen_view',
      properties: { screen_name: 'REC_ReceiptReview' },
    });
    unmount();
    act(() =>
      window.dispatchEvent(
        new CustomEvent(NATIVE_ANALYTICS_EVENT, { detail: { eventName: 'app_opened' } })
      )
    );
    expect(trackNativeEvent).toHaveBeenCalledTimes(1);
  });
  it('웹 문서 실행은 한 번 수집하고 네이티브 앱과 중복하지 않는다', () => {
    jest.mocked(isNativeApp).mockReturnValue(false);
    const { rerender } = render(<AnalyticsTracker />);
    rerender(<AnalyticsTracker />);
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith('app_opened');
  });
});
