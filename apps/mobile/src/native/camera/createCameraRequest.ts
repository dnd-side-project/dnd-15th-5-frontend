import { Camera } from 'expo-camera';

const CAMERA_REQUEST_TIMEOUT_MS = 4 * 60_000;

type CameraExitResult = { status: 'cancelled' } | { status: 'permissionDenied' };
type CameraRequestOptions<Context> = {
  open: (requestId: string, context?: Context) => void;
  alreadyOpenMessage: string;
};

/** 카메라별 대기 요청을 격리하고 권한·시간 제한·늦은 결과 처리를 공통 관리합니다. */
export const createCameraRequest = <Result, Context = void>({
  open,
  alreadyOpenMessage,
}: CameraRequestOptions<Context>) => {
  type CameraResult = Result | CameraExitResult;
  let pending: {
    id: string;
    controller: AbortController;
    resolve: (result: CameraResult) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  let isOpening = false;

  const isActive = (id: string) => pending?.id === id;
  const getSignal = (id: string) => (pending?.id === id ? pending.controller.signal : undefined);
  const finish = (id: string, result: CameraResult) => {
    if (!pending || pending.id !== id) return;
    const request = pending;
    pending = null;
    clearTimeout(request.timer);
    request.controller.abort();
    request.resolve(result);
  };

  const request = async (context?: Context): Promise<CameraResult> => {
    if (isOpening || pending) throw new Error(alreadyOpenMessage);
    isOpening = true;
    try {
      const permission = await Camera.requestCameraPermissionsAsync();
      if (!permission.granted) return { status: 'permissionDenied' };
      return await new Promise<CameraResult>((resolve, reject) => {
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
        const timer = setTimeout(
          () => finish(id, { status: 'cancelled' }),
          CAMERA_REQUEST_TIMEOUT_MS
        );
        const controller = new AbortController();
        pending = { id, resolve, timer, controller };
        try {
          open(id, context);
        } catch (error) {
          clearTimeout(timer);
          pending = null;
          controller.abort();
          reject(error);
        }
      });
    } finally {
      isOpening = false;
    }
  };

  return { request, finish, isActive, getSignal };
};
