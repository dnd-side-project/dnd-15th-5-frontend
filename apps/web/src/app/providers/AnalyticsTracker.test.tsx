import { NATIVE_ANALYTICS_EVENT } from '@chapchap/shared/analytics';
import { act, render } from '@testing-library/react';

import { trackNativeEvent } from '@/shared/lib/analytics';
import { notifyNative } from '@/shared/lib/bridge';

import AnalyticsTracker from './AnalyticsTracker';

jest.mock('@/shared/lib/analytics', () => ({ trackNativeEvent: jest.fn() }));
jest.mock('@/shared/lib/bridge', () => ({ notifyNative: jest.fn() }));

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
});
