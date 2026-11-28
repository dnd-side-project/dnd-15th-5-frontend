import { useNavigate } from 'react-router-dom';

import { MonthlyStickerRecordList } from '@/features/report';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import { BackButton } from '@/shared/ui/back-button';

export default function MonthlyRecordListPage() {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.monthlyRecords);
  const navigate = useNavigate();

  return (
    <main className="mobile-frame top-safe pb-safe-bottom fixed inset-x-0 bottom-0 flex flex-col overflow-hidden bg-neutral-00 px-4">
      <MonthlyStickerRecordList
        headerContent={<BackButton className="mt-0" onClick={() => navigate(-1)} />}
      />
    </main>
  );
}
