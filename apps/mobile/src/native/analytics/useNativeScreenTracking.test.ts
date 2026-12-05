import { renderHook } from '@testing-library/react-native';

import { trackNativeAnalyticsEvent } from '@/shared/lib/analytics';

import { useNativeScreenTracking } from './useNativeScreenTracking';

jest.mock('@/shared/lib/analytics', () => ({ trackNativeAnalyticsEvent: jest.fn() }));

it('네이티브 화면 진입만 수집하고 WebView 경로는 중복하지 않는다', async () => {
  const { rerender } = await renderHook<void, { path: string }>(
    ({ path }) => useNativeScreenTracking(path),
    { initialProps: { path: '/' } }
  );
  await rerender({ path: '/camera' });
  await rerender({ path: '/camera' });
  await rerender({ path: '/place-search' });
  await rerender({ path: '/receipt-confirm' });
  await rerender({ path: '/sticker-camera' });
  expect(jest.mocked(trackNativeAnalyticsEvent).mock.calls).toEqual([
    ['screen_view', { screen_name: 'REC_ReceiptScan' }],
    ['screen_view', { screen_name: 'REC_ReceiptReview' }],
    ['screen_view', { screen_name: 'REC_Take picture' }],
  ]);
});
