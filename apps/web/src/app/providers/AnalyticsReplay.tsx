import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

import { updateReplayCollection } from '@/shared/lib/analytics/mixpanel/mixpanelClient';

/** 라우터가 대상 화면을 커밋한 후에만 Replay를 재개한다. */
export default function AnalyticsReplay() {
  const { pathname, search, hash } = useLocation();
  useLayoutEffect(() => {
    updateReplayCollection();
  }, [pathname, search, hash]);
  return null;
}
