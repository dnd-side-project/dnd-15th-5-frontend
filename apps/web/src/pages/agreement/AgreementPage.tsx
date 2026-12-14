import { useNavigate } from 'react-router-dom';

import { TermsAgreementForm, useTermsAgreement } from '@/features/auth';
import PageHeader from '@/shared/layout/page-header';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';

export default function AgreementPage() {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.agreement);
  const navigate = useNavigate();
  const { isLoading, submitTermsAgreement } = useTermsAgreement();

  return (
    <main className="min-h-screen-safe-bottom flex flex-col">
      <PageHeader onBack={() => navigate(-1)} />

      <h1 className="mt-9.5 px-2 text-heading-01-bold text-neutral-700">
        찹찹 이용을 위한
        <br />
        약관에 동의해주세요
      </h1>

      <TermsAgreementForm isLoading={isLoading} onSubmit={submitTermsAgreement} />
    </main>
  );
}
