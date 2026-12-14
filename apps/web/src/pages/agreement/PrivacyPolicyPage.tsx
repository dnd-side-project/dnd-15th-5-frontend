import { useNavigate } from 'react-router-dom';

import { MarkdownPolicyContent, PRIVACY_POLICY_CONTENT } from '@/features/auth';
import PageHeader from '@/shared/layout/page-header';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';

export default function PrivacyPolicyPage() {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.agreementDetail);
  const navigate = useNavigate();

  return (
    <main className="min-h-screen-safe-bottom flex flex-col">
      <PageHeader onBack={() => navigate(-1)} />

      <MarkdownPolicyContent className="mt-1.5" content={PRIVACY_POLICY_CONTENT} />
    </main>
  );
}
