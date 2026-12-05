import { useNavigate } from 'react-router-dom';

import { MarkdownPolicyContent, TERMS_OF_SERVICE_CONTENT } from '@/features/auth';
import PageHeader from '@/shared/layout/page-header';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';

export default function TermsOfServicePage() {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.agreementDetail);
  const navigate = useNavigate();

  return (
    <main className="min-h-screen-safe-bottom flex flex-col">
      <PageHeader onBack={() => navigate(-1)} />

      <MarkdownPolicyContent className="mt-1.5" content={TERMS_OF_SERVICE_CONTENT} />
    </main>
  );
}
