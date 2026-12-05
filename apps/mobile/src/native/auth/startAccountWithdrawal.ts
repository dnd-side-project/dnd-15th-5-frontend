import { isOAuthCancellationError } from '@chapchap/shared/bridge';
import * as WebBrowser from 'expo-web-browser';

import { createOAuthCallbackUrl, isOAuthCallbackUrl } from './oauthCallbackUrl';
import { resolveOAuthSessionClose } from './resolveOAuthSessionClose';

import type { BridgeResult } from '@chapchap/shared/bridge';

/** Google 탈퇴 재인증을 외부 인증 세션에서 진행하고 앱 callback 결과를 반환합니다. */
export const startAccountWithdrawal = async (
  location: string
): Promise<BridgeResult<'startAccountWithdrawal'>> => {
  const url = new URL(location);
  const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  const isGoogleUrl = url.origin === 'https://accounts.google.com';
  const isApiUrl = apiBaseUrl && url.origin === new URL(apiBaseUrl).origin;

  if (url.protocol !== 'https:' || (!isGoogleUrl && !isApiUrl) || url.username || url.password) {
    throw new Error('유효하지 않은 회원 탈퇴 재인증 주소입니다.');
  }

  const redirectUrl = createOAuthCallbackUrl();
  const startedAt = Date.now();
  const result = await WebBrowser.openAuthSessionAsync(url.toString(), redirectUrl);

  if (result.type === 'cancel' || result.type === 'dismiss') {
    return resolveOAuthSessionClose(startedAt);
  }

  if (result.type !== 'success') {
    return { status: 'error', error: result.type };
  }

  if (!isOAuthCallbackUrl(result.url, redirectUrl)) {
    return { status: 'error', error: 'invalid_callback_url' };
  }

  const params = new URL(result.url).searchParams;
  const error = params.get('error');

  if (error === 'withdrawal_cancelled' || (error && isOAuthCancellationError(error))) {
    return { status: 'cancelled' };
  }

  if (error) return { status: 'error', error };
  if (params.get('withdrawal') === 'success') return { status: 'success' };

  return { status: 'error', error: 'missing_withdrawal_result' };
};
