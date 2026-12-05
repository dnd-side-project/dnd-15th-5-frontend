import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { clearAccessToken } from '@/native/api';
import {
  clearRefreshToken,
  getRefreshToken,
  setRefreshToken,
  startSocialLogin,
  startAccountWithdrawal,
} from '@/native/auth';
import { getCurrentPosition } from '@/native/location';
import { clearPushNotifications, getPushToken } from '@/native/notifications';
import { openReceiptCamera } from '@/native/receipt/openReceiptCamera';
import { scanReceipt } from '@/native/receipt/scanReceipt';
import { saveImageToLibrary } from '@/native/save-image';
import { captureStickerPhoto } from '@/native/sticker/captureStickerPhoto';
import { pickStickerImage } from '@/native/sticker/pickStickerImage';
import {
  hasNativeStickerBackground,
  prepareNativeStickerBackground,
  removeNativeStickerBackground,
  cancelNativeStickerBackground,
} from '@/native/sticker/stickerBackground';

import type { BridgeMessageMap, BridgeMessageType } from '@chapchap/shared/bridge';

type BridgeHandler<TType extends BridgeMessageType> = (
  payload: BridgeMessageMap[TType]['payload']
) => Promise<BridgeMessageMap[TType]['result']> | BridgeMessageMap[TType]['result'];

type BridgeHandlerMap = {
  [TType in BridgeMessageType]: BridgeHandler<TType>;
};

/**
 * 웹에서 온 요청을 처리하는 핸들러 모음.
 *
 * 새 요청 타입을 추가하면 `BridgeMessageMap`과 함께 여기에도 구현을 채워야 하며,
 * 빠뜨리면 타입 검사에서 걸린다.
 * 핸들러에서 던진 오류는 `createBridgeResponse`가 실패 응답으로 바꿔 웹에 전달한다.
 *
 */
export const BRIDGE_HANDLERS: BridgeHandlerMap = {
  pickStickerImage: () => pickStickerImage(),
  prepareStickerBackground: () => prepareNativeStickerBackground(),
  removeStickerBackground: (payload) => removeNativeStickerBackground(payload),
  cancelStickerBackground: (payload) => cancelNativeStickerBackground(payload),
  startAccountWithdrawal: ({ location }) => startAccountWithdrawal(location),
  startSocialLogin: ({ provider, codeChallenge }) => startSocialLogin(provider, codeChallenge),
  getCurrentPosition: () => getCurrentPosition(),
  ping: () => ({
    platform: Platform.OS,
    receivedAt: Date.now(),
    nativeStickerBackground: hasNativeStickerBackground(),
  }),
  saveImage: async ({ base64, fileName }) => {
    await saveImageToLibrary(base64, fileName);

    return { saved: true };
  },
  captureReceipt: () => openReceiptCamera(),
  scanReceipt: () => scanReceipt(),
  captureStickerPhoto: (payload) => captureStickerPhoto(payload),
  getRefreshToken: async () => ({ refreshToken: await getRefreshToken() }),
  saveRefreshToken: async ({ refreshToken }) => {
    clearAccessToken();
    await setRefreshToken(refreshToken);

    return { saved: true };
  },
  clearRefreshToken: async () => {
    clearAccessToken();
    await clearRefreshToken();
    await clearPushNotifications();

    return { cleared: true };
  },
  getPushToken: () => getPushToken(),
  getNotificationPermissionStatus: async () => {
    const permission = await Notifications.getPermissionsAsync();
    const notificationChannel =
      Platform.OS === 'android' ? await Notifications.getNotificationChannelAsync('default') : null;

    return {
      granted:
        permission.granted &&
        notificationChannel?.importance !== Notifications.AndroidImportance.NONE,
    };
  },
  openNotificationSettings: async () => {
    await Linking.openSettings();

    return { opened: true };
  },
};
