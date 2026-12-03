import { ANALYTICS_EVENTS, createStepAttemptProperties } from '@chapchap/shared/analytics';
import { CameraView } from 'expo-camera';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { requestWebViewNavigation } from '@/bridge/webViewNavigation';
import {
  createReceiptConfirmParams,
  getRecordErrorMessage,
  processReceiptImage,
  RecordExitConfirmDialog,
  RECEIPT_BACK_BUTTON_SAFE_AREA_OFFSET,
  ReceiptScanLoading,
} from '@/features/record';
import { createReceiptScanData } from '@/features/record/utils/createReceiptScanData';
import { releaseTemporaryImage, trackTemporaryImage } from '@/native/image/temporaryImageFiles';
import { pickReceiptImageFromLibrary } from '@/native/receipt/pickReceiptImageFromLibrary';
import { finishReceiptScan, getReceiptScanSignal } from '@/native/receipt/scanReceipt';
import { CloseIcon, GalleryIcon } from '@/shared/assets/icons';
import { useCameraPinchZoom } from '@/shared/hooks/useCameraPinchZoom';
import {
  NATIVE_ANALYTICS_SCREENS,
  trackNativeAnalyticsEvent,
  useNativeScreenAnalytics,
} from '@/shared/lib/analytics';
import { BackButton } from '@/shared/ui/back-button';
import { useToast } from '@/shared/ui/toast';

/**
 * 영수증을 촬영하는 화면.
 *
 * 웹 기록에서 요청하면 OCR 결과를 현재 웹 폼으로 반환하고, 그 외에는 `receipt-confirm`으로 이어간다.
 * 좌표는 시안(REC_ReceiptScan, 393x852 기준)을 그대로 옮긴 값이다.
 * 393x852는 상단바·하단바가 노치·홈 인디케이터를 감안해 그려진 크기라 안전영역을 더하지 않는다.
 */
export default function ReceiptCameraScreen() {
  const { scanId = '' } = useLocalSearchParams<{ scanId?: string }>();
  const mounted = useRef(false);
  const activeAttempt = useRef<AbortController | null>(null);
  const completedSourceUri = useRef<string | null>(null);
  useEffect(() => {
    mounted.current = true;
    const scanSignal = scanId ? getReceiptScanSignal(scanId) : undefined;
    return () => {
      mounted.current = false;
      activeAttempt.current?.abort();
      void Promise.resolve().then(() => {
        if (mounted.current) return;
        releaseTemporaryImage(completedSourceUri.current);
        completedSourceUri.current = null;
        if (scanSignal && !scanSignal.aborted) finishReceiptScan(scanId, { status: 'cancelled' });
      });
    };
  }, [scanId]);
  useFocusEffect(useCallback(() => () => activeAttempt.current?.abort(), []));
  useNativeScreenAnalytics(NATIVE_ANALYTICS_SCREENS.receiptScan);

  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const cameraRef = useRef<CameraView>(null);
  const attemptCountRef = useRef(0);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const { zoom, selectedLens, panHandlers, loadLenses } = useCameraPinchZoom(cameraRef);
  // NOTE: 촬영과 갤러리 선택 중 하나만 동시에 진행될 수 있어 상태 하나로 함께 관리한다.
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [scanImageUri, setScanImageUri] = useState<string | null>(null);

  const handleCameraReady = () => {
    setIsCameraReady(true);
    loadLenses();
  };

  const handleClose = () => {
    if (scanId) {
      router.back();
      return;
    }
    requestWebViewNavigation('/home');
    router.dismissTo('/');
  };

  const showExpiredScan = () =>
    showToast({ message: '촬영 대기 시간이 지났어요. 닫고 다시 촬영해주세요.', type: 'info' });

  const trackReceiptScanAttempt = (inputMethod: 'camera' | 'photo_library') => {
    attemptCountRef.current += 1;
    trackNativeAnalyticsEvent(ANALYTICS_EVENTS.stepAttempted, {
      step_name: NATIVE_ANALYTICS_SCREENS.receiptScan.screenName,
      screen_name: NATIVE_ANALYTICS_SCREENS.receiptScan.screenName,
      screen_path: NATIVE_ANALYTICS_SCREENS.receiptScan.screenPath,
      input_method: inputMethod,
      ...createStepAttemptProperties(attemptCountRef.current),
    });
  };

  const completeReceiptScan = (
    receipt: Awaited<ReturnType<typeof processReceiptImage>>,
    inputMethod: 'camera' | 'photo_library'
  ) => {
    const webReceipt = scanId ? createReceiptScanData(receipt) : null;
    trackNativeAnalyticsEvent(ANALYTICS_EVENTS.stepCompleted, {
      step_name: NATIVE_ANALYTICS_SCREENS.receiptScan.screenName,
      screen_name: NATIVE_ANALYTICS_SCREENS.receiptScan.screenName,
      screen_path: NATIVE_ANALYTICS_SCREENS.receiptScan.screenPath,
      completion_reason: 'ocr_succeeded',
      input_method: inputMethod,
      attempt_number: attemptCountRef.current,
    });
    if (webReceipt) {
      router.back();
      finishReceiptScan(scanId, { status: 'success', receipt: webReceipt });
      return;
    }
    router.replace({ pathname: '/receipt-confirm', params: createReceiptConfirmParams(receipt) });
  };

  const runReceiptAttempt = async (
    inputMethod: 'camera' | 'photo_library',
    getImage: () => Promise<Parameters<typeof processReceiptImage>[0] | null>
  ) => {
    if (activeAttempt.current || completedSourceUri.current) return;
    const scanSignal = scanId ? getReceiptScanSignal(scanId) : undefined;
    if (scanId && (!scanSignal || scanSignal.aborted)) {
      showExpiredScan();
      return;
    }

    const controller = new AbortController();
    const cancel = () => controller.abort();
    scanSignal?.addEventListener('abort', cancel);
    activeAttempt.current = controller;
    setIsProcessing(true);

    let sourceUri: string | undefined;
    let normalizedUri: string | undefined;
    let didShowPreview = false;
    let didNavigate = false;
    try {
      if (inputMethod === 'camera') trackReceiptScanAttempt(inputMethod);
      const image = await getImage();
      sourceUri = image?.uri;
      if (!image || controller.signal.aborted || !mounted.current) return;

      if (inputMethod === 'photo_library') trackReceiptScanAttempt(inputMethod);
      didShowPreview = true;
      setScanImageUri(image.uri);

      const receipt = await processReceiptImage(image, controller.signal);
      normalizedUri = receipt.uri;
      if (controller.signal.aborted || !mounted.current) return;

      completeReceiptScan(receipt, inputMethod);
      didNavigate = true;
      if (mounted.current) completedSourceUri.current = sourceUri ?? null;
    } catch (error) {
      if (!mounted.current || controller.signal.aborted) return;
      const message = getRecordErrorMessage(error);
      if (message) {
        showToast({ message, type: 'info' });
        return;
      }
      Alert.alert(
        inputMethod === 'camera' ? '사진을 처리하지 못했습니다' : '사진을 가져오지 못했습니다'
      );
    } finally {
      scanSignal?.removeEventListener('abort', cancel);
      if (!didNavigate || scanId) releaseTemporaryImage(normalizedUri);
      if (!didNavigate || !mounted.current) releaseTemporaryImage(sourceUri);
      activeAttempt.current = null;
      if (mounted.current && !didNavigate) {
        if (didShowPreview) setIsCameraReady(false);
        setScanImageUri(null);
        setIsProcessing(false);
        if (scanSignal?.aborted) showExpiredScan();
      }
    }
  };

  const handleCapture = () => {
    const camera = cameraRef.current;
    if (!camera || !isCameraReady) return;

    void runReceiptAttempt('camera', async () => {
      // NOTE: 압축은 normalizeReceiptImage가 백엔드 제약에 맞춰 처리하므로 최대 화질로 촬영한다.
      const picture = await camera.takePictureAsync();
      trackTemporaryImage(picture.uri);
      return picture;
    });
  };

  const handlePickFromLibrary = () => {
    void runReceiptAttempt('photo_library', async () => {
      const picked = await pickReceiptImageFromLibrary();
      return picked.status === 'picked' ? picked : null;
    });
  };

  const isBackDisabled = isProcessing && !scanImageUri;
  const backButton = (
    <BackButton
      onPress={() => {
        if (scanImageUri) {
          activeAttempt.current?.abort();
          return;
        }
        router.back();
      }}
      disabled={isBackDisabled}
      variant="light"
      accessibilityLabel={scanImageUri ? '인식 취소하고 카메라로 돌아가기' : undefined}
      className={`absolute left-4 ${isBackDisabled ? 'opacity-40' : ''}`}
      style={{ top: insets.top + RECEIPT_BACK_BUTTON_SAFE_AREA_OFFSET }}
    />
  );

  if (scanImageUri) {
    return (
      <View className="flex-1">
        <ReceiptScanLoading imageUri={scanImageUri} />
        {backButton}
      </View>
    );
  }

  return (
    <View className="flex-1 bg-neutral-900" {...panHandlers}>
      {/* NOTE: CameraView는 react-native 외부 컴포넌트라 Uniwind의 className이 적용되지 않으므로 style을 쓴다. */}
      <CameraView
        ref={cameraRef}
        style={{ flex: 1 }}
        facing="back"
        zoom={zoom}
        selectedLens={selectedLens}
        onCameraReady={handleCameraReady}
      />

      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-33.5 bg-neutral-900/80" />
      <View pointerEvents="none" className="absolute inset-x-0 bottom-0 h-44.5 bg-neutral-900/80" />

      <View pointerEvents="none" className="absolute right-4 bottom-48.5 left-4 items-center">
        <View className="toast-surface toast-content toast-primary px-5">
          <Text className="toast-text text-center font-pretendard-regular">
            주요정보를 중앙에 배치시켜 촬영해주세요
          </Text>
        </View>
      </View>

      {backButton}

      <Pressable
        onPress={() => (scanId ? handleClose() : setIsExitConfirmOpen(true))}
        disabled={isProcessing}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={scanId ? '영수증 촬영 취소' : '기록 닫고 홈으로 이동'}
        className={`absolute right-4 h-6 w-6 items-center justify-center ${isProcessing ? 'opacity-40' : ''}`}
        style={{ top: insets.top + RECEIPT_BACK_BUTTON_SAFE_AREA_OFFSET }}
      >
        {/* #ffffff = neutral-00 */}
        <CloseIcon width={14} height={14} color="#ffffff" />
      </Pressable>

      <Pressable
        onPress={handlePickFromLibrary}
        disabled={isProcessing}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="사진 보관함에서 선택"
        className={`absolute bottom-[74.5px] left-10 h-15 w-15 items-center justify-center rounded-full bg-neutral-900/80 ${isProcessing ? 'opacity-40' : ''}`}
      >
        {/* #ffffff = neutral-00 */}
        <GalleryIcon width={26} height={26} color="#ffffff" />
      </Pressable>

      <View className="absolute inset-x-0 bottom-16.75 items-center">
        <Pressable
          onPress={handleCapture}
          disabled={!isCameraReady || isProcessing}
          accessibilityRole="button"
          accessibilityLabel="영수증 촬영"
          className={`h-18.75 w-18.75 items-center justify-center rounded-full bg-neutral-00 ${!isCameraReady || isProcessing ? 'opacity-40' : ''}`}
        >
          <View className="h-15 w-15 rounded-full border-[3px] border-neutral-900" />
        </Pressable>
      </View>

      {isExitConfirmOpen && (
        <RecordExitConfirmDialog
          onExit={handleClose}
          onContinue={() => setIsExitConfirmOpen(false)}
        />
      )}
    </View>
  );
}
