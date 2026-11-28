import { GoogleLoginButton, KakaoLoginButton } from '@/features/auth';
import LoginLogoImage from '@/shared/assets/images/logo-login.png';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';

export default function LoginPage() {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.login);
  return (
    <main className="flex min-h-screen-safe-bottom items-center">
      <div className="flex w-full flex-col items-center gap-20">
        <img src={LoginLogoImage} alt="ChapChap" className="w-[204px]" />
        <div className="flex w-full flex-col gap-5">
          <KakaoLoginButton />
          <GoogleLoginButton />
        </div>
      </div>
    </main>
  );
}
