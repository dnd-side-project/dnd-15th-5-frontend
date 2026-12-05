import { trackEvent } from '@/shared/lib/analytics';
import { isNativeApp, notifyNative } from '@/shared/lib/bridge';

import {
  getRecordAnalyticsSessionId,
  recordAnalytics,
  startRecordAnalytics,
} from './recordAnalytics';

jest.mock('@/shared/lib/bridge', () => ({ isNativeApp: jest.fn(), notifyNative: jest.fn() }));
jest.mock('@/shared/lib/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('@/shared/lib/analytics/core/collectionPolicy', () => ({
  isAnalyticsCollectionEnabled: () => true,
}));
const id = 'a6ef01b2-c347-401a-9dbc-25d68dc77042';
beforeEach(() => {
  recordAnalytics({ operation: 'abandon' });
  jest.clearAllMocks();
});
it('일반 웹은 로컬 기록 세션에서만 이벤트를 생성한다', () => {
  jest.mocked(isNativeApp).mockReturnValue(false);
  startRecordAnalytics(id);
  recordAnalytics({ operation: 'completed', method: 'manual', stickerType: 'basic' });
  expect(trackEvent).toHaveBeenCalledWith('record_started', { record_session_id: id });
  expect(trackEvent).toHaveBeenCalledWith(
    'record_completed',
    expect.objectContaining({ record_session_id: id })
  );
  expect(notifyNative).not.toHaveBeenCalled();
  expect(getRecordAnalyticsSessionId()).toBeNull();
});
it('앱은 단일 네이티브 타이머에 명령만 전달해 웹에서 중복 생성하지 않는다', () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  startRecordAnalytics(id);
  recordAnalytics({ operation: 'step', step: 'place_search' });
  recordAnalytics({ operation: 'completed', method: 'receipt', stickerType: 'custom' });
  expect(trackEvent).not.toHaveBeenCalled();
  expect(notifyNative).toHaveBeenCalledWith('analyticsCommand', {
    action: 'record',
    command: { operation: 'completed', sessionId: id, method: 'receipt', stickerType: 'custom' },
  });
});
