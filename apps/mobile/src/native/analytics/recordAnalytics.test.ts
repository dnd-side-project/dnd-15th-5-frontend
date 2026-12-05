import { AppState } from 'react-native';

import { trackNativeAnalyticsEvent } from '@/shared/lib/analytics';

import {
  handleNativeRecordAnalytics,
  nativeRecordAnalytics,
  observeNativeRecordActivity,
} from './recordAnalytics';

import type { AppStateStatus } from 'react-native';

jest.mock('@/shared/lib/analytics', () => ({ trackNativeAnalyticsEvent: jest.fn() }));
const id = 'a6ef01b2-c347-401a-9dbc-25d68dc77042';

it('앱의 촬영·검색 시간은 한 번만 합산하고 inactive·background 시간은 제외한다', () => {
  let now = 0;
  const clock = jest.spyOn(performance, 'now').mockImplementation(() => now);
  let onState: (state: AppStateStatus) => void;
  const add = jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, callback) => {
    onState = callback;
    return { remove: jest.fn() };
  });
  AppState.currentState = 'active';
  const stop = observeNativeRecordActivity();
  try {
    handleNativeRecordAnalytics({ operation: 'start', sessionId: id });
    nativeRecordAnalytics({ operation: 'step', step: 'camera' });
    now = 2000;
    onState!('inactive');
    onState!('background');
    now = 12000;
    onState!('inactive');
    onState!('active');
    nativeRecordAnalytics({ operation: 'step', step: 'place_search' });
    now = 18000;
    nativeRecordAnalytics({ operation: 'completed', method: 'receipt', stickerType: 'none' });
    expect(trackNativeAnalyticsEvent).toHaveBeenCalledWith('record_completed', {
      record_session_id: id,
      method: 'receipt',
      sticker_type: 'none',
      duration_sec: 8,
    });
    expect(
      jest.mocked(trackNativeAnalyticsEvent).mock.calls.filter(([event]) => event === 'app_opened')
    ).toHaveLength(2);
  } finally {
    stop();
    add.mockRestore();
    clock.mockRestore();
  }
});
