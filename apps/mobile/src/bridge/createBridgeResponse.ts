import { BRIDGE_MESSAGE_KIND } from '@chapchap/shared/bridge';

import { BRIDGE_HANDLERS } from './handlers';

import type { BridgeRequest, BridgeResponse } from '@chapchap/shared/bridge';

/**
 * 웹에서 온 요청을 처리해 응답 메시지를 만든다.
 *
 * 처리 중 오류가 나거나 알 수 없는 요청 타입이면 실패 응답을 돌려주므로,
 * 웹 쪽 요청이 타임아웃까지 대기하지 않는다.
 */
export const createBridgeResponse = async (request: BridgeRequest): Promise<BridgeResponse> => {
  const handler = BRIDGE_HANDLERS[request.type];

  if (!handler) {
    return {
      kind: BRIDGE_MESSAGE_KIND.RESPONSE,
      id: request.id,
      type: request.type,
      ok: false,
      error: { message: `처리할 수 없는 요청입니다: ${request.type}` },
    };
  }

  try {
    switch (request.type) {
      case 'pickStickerImage':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.pickStickerImage(request.payload),
        };
      case 'prepareStickerBackground':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.prepareStickerBackground(request.payload),
        };
      case 'removeStickerBackground':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.removeStickerBackground(request.payload),
        };
      case 'cancelStickerBackground':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.cancelStickerBackground(request.payload),
        };
      case 'startAccountWithdrawal':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.startAccountWithdrawal(request.payload),
        };
      case 'startSocialLogin':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.startSocialLogin(request.payload),
        };
      case 'getCurrentPosition':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.getCurrentPosition(request.payload),
        };
      case 'ping':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.ping(request.payload),
        };
      case 'saveImage':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.saveImage(request.payload),
        };
      case 'captureStickerPhoto':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.captureStickerPhoto(request.payload),
        };
      case 'captureReceipt':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.captureReceipt(request.payload),
        };
      case 'scanReceipt':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.scanReceipt(request.payload),
        };
      case 'getRefreshToken':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.getRefreshToken(request.payload),
        };
      case 'saveRefreshToken':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.saveRefreshToken(request.payload),
        };
      case 'clearRefreshToken':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.clearRefreshToken(request.payload),
        };
      case 'getPushToken':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.getPushToken(request.payload),
        };
      case 'getNotificationPermissionStatus':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.getNotificationPermissionStatus(request.payload),
        };
      case 'openNotificationSettings':
        return {
          kind: BRIDGE_MESSAGE_KIND.RESPONSE,
          id: request.id,
          type: request.type,
          ok: true,
          result: await BRIDGE_HANDLERS.openNotificationSettings(request.payload),
        };
    }
  } catch (error) {
    return {
      kind: BRIDGE_MESSAGE_KIND.RESPONSE,
      id: request.id,
      type: request.type,
      ok: false,
      error: { message: error instanceof Error ? error.message : '알 수 없는 오류입니다' },
    };
  }
};
