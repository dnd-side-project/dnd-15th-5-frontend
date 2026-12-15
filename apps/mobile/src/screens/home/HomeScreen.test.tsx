import { ANALYTICS_EVENTS, NATIVE_ANALYTICS_EVENT } from '@chapchap/shared/analytics';
import { act, render } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { AppState, BackHandler, Linking, Platform } from 'react-native';

import { requestWebViewNavigation } from '@/bridge/webViewNavigation';
import { handleAnalyticsCommand } from '@/native/analytics/firebaseAnalytics';
import { prepareNativeStickerBackground } from '@/native/sticker/stickerBackground';
import { trackNativeAnalyticsEvent } from '@/shared/lib/analytics';
import { resetNativeAnalyticsForTest } from '@/shared/lib/analytics/nativeAnalytics';

import HomeScreen from './HomeScreen';

let mockNativePathname = '/';
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserPresentationStyle: { FULL_SCREEN: 'fullScreen' },
  WebBrowserResultType: { CANCEL: 'cancel' },
}));
jest.mock('uniwind', () => ({
  useCSSVariable: () => ['#ffffff', '#1f1f1f'],
}));
jest.mock('@/native/sticker/stickerBackground', () => ({
  prepareNativeStickerBackground: jest.fn().mockResolvedValue({ ready: true, backend: 'cpu' }),
}));
jest.mock('@/native/analytics/firebaseAnalytics', () => ({
  handleAnalyticsCommand: jest.fn(),
}));

jest.mock('expo-router', () => ({ usePathname: () => mockNativePathname }));

const mockCreateBridgeResponse = jest.fn();
const mockCreateResponseScript = jest.fn((_response: unknown, _trustedOrigin: string) => 'true;');
const mockCreateAppActiveScript = jest.fn((_trustedOrigin: string) => 'app-active;');
const mockSubscribeNotificationResponses = jest.fn((_listener: (path: string) => void) =>
  jest.fn()
);
const mockClearNotificationBadge = jest.fn();
const removeBackHandler = jest.fn();
const removeAppStateHandler = jest.fn();
type HardwareBackHandler = Parameters<typeof BackHandler.addEventListener>[1];
type AppStateChangeHandler = Parameters<typeof AppState.addEventListener>[1];
let hardwareBackHandler: HardwareBackHandler | undefined;
let appStateChangeHandler: AppStateChangeHandler | undefined;
const hardwareBackPressEvent = { type: 'hardwareBackPress', timeStamp: 0 };
const edgeToEdgeEdges = {
  top: 'off',
  right: 'off',
  bottom: 'off',
  left: 'off',
};

jest.mock('react-native-webview', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const goBack = jest.fn();
  const injectJavaScript = jest.fn();
  const reload = jest.fn();
  const WebView = React.forwardRef(function MockWebView(props, ref) {
    React.useImperativeHandle(ref, () => ({
      goBack,
      injectJavaScript,
      reload,
    }));

    return React.createElement(View, props);
  });

  return { WebView, __mockGoBack: goBack, __mockInjectJavaScript: injectJavaScript };
});

const { __mockGoBack: mockGoBack, __mockInjectJavaScript: mockInjectJavaScript } = jest.requireMock(
  'react-native-webview'
) as { __mockGoBack: jest.Mock; __mockInjectJavaScript: jest.Mock };

jest.mock('@/bridge', () => ({
  createAppActiveScript: (trustedOrigin: string) => mockCreateAppActiveScript(trustedOrigin),
  createBridgeResponse: (message: unknown) => mockCreateBridgeResponse(message),
  createResponseScript: (response: unknown, trustedOrigin: string) =>
    mockCreateResponseScript(response, trustedOrigin),
  getTrustedInternalUrl: (path: string, trustedOrigin: string) => {
    const url = new URL(path, trustedOrigin);
    return url.origin === trustedOrigin ? url.toString() : null;
  },
  getUrlOrigin: (url: string) => new URL(url).origin,
  isTrustedBridgeUrl: (url: string, trustedOrigin: string) => new URL(url).origin === trustedOrigin,
  isBridgeEvent: (message: { kind?: string }) => message?.kind === 'event',
  parseBridgeMessage: (message: string) => JSON.parse(message),
  respondToBridgeRequest: async (
    message: { kind?: string },
    trustedOrigin: string,
    responseTarget: { injectJavaScript: (script: string) => void } | null
  ) => {
    if (message.kind !== 'request') return false;

    const response = await mockCreateBridgeResponse(message);
    responseTarget?.injectJavaScript(mockCreateResponseScript(response, trustedOrigin));
    return true;
  },
}));
jest.mock('@/native/notifications', () => ({
  clearNotificationBadge: () => mockClearNotificationBadge(),
  subscribeNotificationResponses: (listener: (path: string) => void) =>
    mockSubscribeNotificationResponses(listener),
}));

describe('<HomeScreen />', () => {
  const originalWebUrl = process.env.EXPO_PUBLIC_WEB_URL;

  beforeEach(() => {
    jest.mocked(prepareNativeStickerBackground).mockClear();
    jest.mocked(WebBrowser.openBrowserAsync).mockReset();
    jest.mocked(WebBrowser.openBrowserAsync).mockResolvedValue({
      type: WebBrowser.WebBrowserResultType.CANCEL,
    });
    mockNativePathname = '/';
    jest.replaceProperty(Platform, 'OS', 'ios');
    resetNativeAnalyticsForTest();
    hardwareBackHandler = undefined;
    appStateChangeHandler = undefined;
    mockGoBack.mockReset();
    mockInjectJavaScript.mockReset();
    removeBackHandler.mockReset();
    removeAppStateHandler.mockReset();
    mockCreateAppActiveScript.mockClear();
    mockCreateBridgeResponse.mockReset();
    mockCreateBridgeResponse.mockResolvedValue({});
    mockCreateResponseScript.mockClear();
    mockSubscribeNotificationResponses.mockClear();
    mockClearNotificationBadge.mockClear();
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_eventName, handler) => {
      hardwareBackHandler = handler;
      return { remove: removeBackHandler };
    });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_eventName, handler) => {
      appStateChangeHandler = handler;
      return { remove: removeAppStateHandler };
    });
    jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(true);
  });

  it('홈 진입과 재렌더링만으로 배경 제거 모델을 초기화하지 않는다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { rerender } = await render(<HomeScreen />);
    await rerender(<HomeScreen />);
    expect(prepareNativeStickerBackground).not.toHaveBeenCalled();
  });

  it('푸시 알림을 누르면 알림의 상세 경로로 이동한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    await render(<HomeScreen />);
    const onNotificationOpen = mockSubscribeNotificationResponses.mock.calls[0]?.[0];

    await act(async () => {
      onNotificationOpen?.('/report/monthly-report?yearMonth=2026-09');
    });

    expect(mockInjectJavaScript).toHaveBeenCalledWith(
      'window.location.replace("https://chapchap.example.com/report/monthly-report?yearMonth=2026-09"); true;'
    );
  });

  it('홈 추천 내부의 뒤로가기는 WebView 기록 대신 웹 이벤트로 전달한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);
    await act(async () => {
      getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          url: 'https://chapchap.example.com/home',
          data: JSON.stringify({
            kind: 'event',
            type: 'routeChanged',
            payload: { pathname: '/home', canGoBackInPage: true },
          }),
        },
      });
    });
    let handled;
    await act(async () => {
      handled = hardwareBackHandler?.(hardwareBackPressEvent);
    });
    expect(handled).toBe(true);
    expect(mockGoBack).not.toHaveBeenCalled();
    expect(mockInjectJavaScript).toHaveBeenCalledWith(
      expect.stringContaining('chapchap:native-page-back')
    );
    await act(async () => {
      getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          url: 'https://chapchap.example.com/home',
          data: JSON.stringify({
            kind: 'event',
            type: 'routeChanged',
            payload: { pathname: '/home' },
          }),
        },
      });
    });
    expect(hardwareBackHandler?.(hardwareBackPressEvent)).toBe(false);
  });

  afterEach(() => {
    resetNativeAnalyticsForTest();
    jest.restoreAllMocks();
    process.env.EXPO_PUBLIC_WEB_URL = originalWebUrl;
  });

  it('웹 주소가 설정되지 않으면 안내 문구를 보여준다', async () => {
    delete process.env.EXPO_PUBLIC_WEB_URL;

    const { getByText } = await render(<HomeScreen />);

    getByText('웹 주소가 설정되지 않았습니다');
  });

  it('웹 주소가 설정되면 로그인 진입점인 루트 경로를 최초로 띄운다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'http://192.168.0.2:5173/record';

    const { getByTestId } = await render(<HomeScreen />);

    expect(getByTestId('home-webview')).toHaveProp('source', {
      uri: 'http://192.168.0.2:5173/',
    });
    expect(getByTestId('home-safe-area').props.edges).toEqual(edgeToEdgeEdges);
    expect(getByTestId('home-webview')).toHaveProp('automaticallyAdjustContentInsets', false);
    expect(getByTestId('home-webview')).toHaveProp('contentInsetAdjustmentBehavior', 'never');
    expect(getByTestId('home-webview')).toHaveProp('allowsBackForwardNavigationGestures', true);
    expect(getByTestId('home-webview')).toHaveProp('setSupportMultipleWindows', false);
  });

  it('Android에서는 기존 네이티브 상단 Safe Area 처리를 유지한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);

    expect(getByTestId('home-safe-area').props.edges).toEqual({
      top: 'additive',
      right: 'additive',
      bottom: 'off',
      left: 'additive',
    });
    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({
            kind: 'event',
            type: 'routeChanged',
            payload: { pathname: '/home' },
          }),
          url: 'https://chapchap.example.com/home',
        },
      });
    });
    expect(getByTestId('home-safe-area').props.edges).toEqual(edgeToEdgeEdges);
  });

  it('백그라운드에서 앱으로 돌아오면 WebView에 활성화 이벤트를 전달한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    await render(<HomeScreen />);

    await act(async () => {
      appStateChangeHandler?.('background');
      appStateChangeHandler?.('active');
    });

    expect(mockCreateAppActiveScript).toHaveBeenCalledWith('https://chapchap.example.com');
    expect(mockInjectJavaScript).toHaveBeenCalledWith('app-active;');
  });

  it('네이티브 화면의 분석 이벤트를 메인 WebView에 전달한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);

    await act(async () => {
      trackNativeAnalyticsEvent(ANALYTICS_EVENTS.screenViewed, {
        screen_name: 'REC_ReceiptScan',
      });
    });
    expect(mockInjectJavaScript).not.toHaveBeenCalled();

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({ kind: 'event', type: 'analyticsReady', payload: {} }),
          url: 'https://chapchap.example.com/',
        },
      });
    });

    expect(mockInjectJavaScript).toHaveBeenCalledWith(
      expect.stringContaining(`new CustomEvent(${JSON.stringify(NATIVE_ANALYTICS_EVENT)}`)
    );
    expect(mockInjectJavaScript).toHaveBeenCalledWith(
      expect.stringContaining('"screen_name":"REC_ReceiptScan"')
    );
  });

  it('WebView가 새 문서를 로드하면 다음 준비 신호까지 분석 이벤트를 보관한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({ kind: 'event', type: 'analyticsReady', payload: {} }),
          url: 'https://chapchap.example.com/',
        },
      });
      getByTestId('home-webview').props.onLoadStart();
      trackNativeAnalyticsEvent(ANALYTICS_EVENTS.recordStarted, {
        record_session_id: 'a6ef01b2-c347-401a-9dbc-25d68dc77042',
      });
    });

    expect(mockInjectJavaScript).not.toHaveBeenCalled();

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({ kind: 'event', type: 'analyticsReady', payload: {} }),
          url: 'https://chapchap.example.com/home',
        },
      });
    });

    expect(mockInjectJavaScript).toHaveBeenCalledWith(
      expect.stringContaining('"record_session_id":"a6ef01b2-c347-401a-9dbc-25d68dc77042"')
    );
  });

  it('iOS 페이지 전환 중 WebView의 크기와 Safe Area를 유지한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'http://192.168.0.2:5173';
    const { getByTestId } = await render(<HomeScreen />);

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({
            kind: 'event',
            type: 'routeChanged',
            payload: { pathname: '/home' },
          }),
          url: 'http://192.168.0.2:5173/home',
        },
      });
    });

    expect(getByTestId('home-safe-area').props.edges).toEqual(edgeToEdgeEdges);
    expect(getByTestId('home-webview')).toHaveProp('allowsBackForwardNavigationGestures', false);

    const initialWebView = getByTestId('home-webview');
    const initialSource = initialWebView.props.source;
    for (const pathname of [
      '/report',
      '/home',
      '/home/search',
      '/notifications',
      '/my-page',
      '/home/recommendation/search',
      '/home/recommendation/map',
      '/record',
      '/record/shop/search',
      '/record/135/edit',
    ] as const) {
      await act(async () => {
        await getByTestId('home-webview').props.onMessage({
          nativeEvent: {
            data: JSON.stringify({ kind: 'event', type: 'routeChanged', payload: { pathname } }),
            url: `http://192.168.0.2:5173${pathname}`,
          },
        });
      });
      expect(getByTestId('home-safe-area').props.edges).toEqual(edgeToEdgeEdges);
      expect(getByTestId('home-webview')).toBe(initialWebView);
      expect(getByTestId('home-webview').props.source).toBe(initialSource);
      expect(getByTestId('home-webview')).toHaveStyle({ height: '100%', width: '100%' });
    }

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({
            kind: 'event',
            type: 'routeChanged',
            payload: { pathname: '/report' },
          }),
          url: 'http://192.168.0.2:5173/report',
        },
      });
    });

    expect(getByTestId('home-safe-area').props.edges).toEqual(edgeToEdgeEdges);
    expect(getByTestId('home-webview')).toHaveProp('allowsBackForwardNavigationGestures', true);

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({
            kind: 'event',
            type: 'routeChanged',
            payload: { pathname: '/report/monthly-report' },
          }),
          url: 'http://192.168.0.2:5173/report/monthly-report',
        },
      });
    });

    expect(getByTestId('home-safe-area').props.edges).toEqual(edgeToEdgeEdges);
    expect(getByTestId('home-webview')).toHaveProp('allowsBackForwardNavigationGestures', true);

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({
            kind: 'event',
            type: 'routeChanged',
            payload: { pathname: '/my-page' },
          }),
          url: 'http://192.168.0.2:5173/my-page',
        },
      });
    });

    expect(getByTestId('home-safe-area').props.edges).toEqual(edgeToEdgeEdges);
    expect(getByTestId('home-webview')).toHaveProp('allowsBackForwardNavigationGestures', true);
  });

  it('설정된 웹 주소와 다른 origin의 브릿지 요청은 처리하지 않는다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({ kind: 'request', id: 'request-01', type: 'ping', payload: {} }),
          url: 'https://evil.example.com',
        },
      });
    });

    expect(mockCreateBridgeResponse).not.toHaveBeenCalled();
  });

  it('지도에서 요청한 현재 위치를 네이티브 브릿지로 처리해 WebView에 응답한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const bridgeResponse = {
      kind: 'response',
      id: 'position-01',
      type: 'getCurrentPosition',
      ok: true,
      result: { latitude: 37.5665, longitude: 126.978 },
    };
    mockCreateBridgeResponse.mockResolvedValue(bridgeResponse);
    const { getByTestId } = await render(<HomeScreen />);

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({
            kind: 'request',
            id: 'position-01',
            type: 'getCurrentPosition',
            payload: {},
          }),
          url: 'https://chapchap.example.com/home',
        },
      });
    });

    expect(mockCreateBridgeResponse).toHaveBeenCalledWith({
      kind: 'request',
      id: 'position-01',
      type: 'getCurrentPosition',
      payload: {},
    });
    expect(mockCreateResponseScript).toHaveBeenCalledWith(
      bridgeResponse,
      'https://chapchap.example.com'
    );
    expect(mockInjectJavaScript).toHaveBeenCalledWith('true;');
  });

  it.each([
    'https://www.google.com/maps/search/?api=1&query=투썸플레이스',
    'http://www.google.com/maps/search/?api=1&query=coffee',
    'https://google.com/maps?query=coffee',
    'https://maps.google.com/?q=coffee',
  ])(
    '같은 origin은 WebView에서 열고 Google Maps는 인앱 브라우저로 연다: %s',
    async (googleMapsUrl) => {
      process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
      const { getByTestId } = await render(<HomeScreen />);
      const shouldStartLoad = getByTestId('home-webview').props.onShouldStartLoadWithRequest;

      expect(shouldStartLoad({ url: 'https://chapchap.example.com/home/shop/101' })).toBe(true);
      expect(shouldStartLoad({ url: googleMapsUrl })).toBe(false);
      expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(googleMapsUrl, {
        dismissButtonStyle: 'close',
        presentationStyle: 'fullScreen',
        enableBarCollapsing: false,
        toolbarColor: '#ffffff',
        controlsColor: '#1f1f1f',
        showTitle: true,
        createTask: false,
      });
      expect(Linking.openURL).not.toHaveBeenCalled();
    }
  );

  it.each([
    'https://example.com/maps',
    'https://www.google.com/maps-other',
    'https://maps.google.com.example.com/',
    'https://www.google.com/search?q=maps',
  ])('다른 HTTP(S) 링크는 기존처럼 기기로 전달한다: %s', async (url) => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);

    expect(getByTestId('home-webview').props.onShouldStartLoadWithRequest({ url })).toBe(false);
    expect(Linking.openURL).toHaveBeenCalledWith(url);
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  it.each(['tel:0212345678', 'custom://maps', 'comgooglemaps://?q=coffee'])(
    '기존에 허용하지 않던 스킴은 계속 차단한다: %s',
    async (url) => {
      process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
      const { getByTestId } = await render(<HomeScreen />);

      expect(getByTestId('home-webview').props.onShouldStartLoadWithRequest({ url })).toBe(false);
      expect(Linking.openURL).not.toHaveBeenCalled();
      expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
    }
  );

  it('인앱 브라우저 실행이 실패해도 Google Maps를 WebView에서 열지 않는다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    jest
      .mocked(WebBrowser.openBrowserAsync)
      .mockRejectedValueOnce(new Error('Browser unavailable'));
    const { getByTestId } = await render(<HomeScreen />);

    await act(async () => {
      expect(
        getByTestId('home-webview').props.onShouldStartLoadWithRequest({
          url: 'https://www.google.com/maps/search/?api=1&query=coffee',
        })
      ).toBe(false);
    });
    expect(Linking.openURL).not.toHaveBeenCalled();
  });

  it('이메일 링크는 WebView에서 막고 기기의 메일 앱으로 전달한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);
    const shouldStartLoad = getByTestId('home-webview').props.onShouldStartLoadWithRequest;
    const mailtoUrl = 'mailto:contact@chapchap.kr?subject=%5BChapChap%5D%20%EB%AC%B8%EC%9D%98';

    expect(shouldStartLoad({ url: mailtoUrl })).toBe(false);
    expect(Linking.openURL).toHaveBeenCalledWith(mailtoUrl);
  });

  it('카카오톡 공유 스킴은 WebView에서 막고 카카오톡 앱으로 전달한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);
    const shouldStartLoad = getByTestId('home-webview').props.onShouldStartLoadWithRequest;
    const kakaoLinkUrl = 'kakaolink://send?appkey=javascript-key';

    expect(shouldStartLoad({ url: kakaoLinkUrl })).toBe(false);
    expect(Linking.openURL).toHaveBeenCalledWith(kakaoLinkUrl);
  });

  it('Android 카카오 Intent는 카카오링크 스킴으로 변환해 실행한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);
    const shouldStartLoad = getByTestId('home-webview').props.onShouldStartLoadWithRequest;
    const kakaoIntentUrl =
      'intent://send?appkey=javascript-key#Intent;scheme=kakaolink;package=com.kakao.talk;end';

    expect(shouldStartLoad({ url: kakaoIntentUrl })).toBe(false);
    expect(Linking.openURL).toHaveBeenCalledWith('kakaolink://send?appkey=javascript-key');
  });

  it('카카오톡을 실행할 수 없으면 Android Intent의 fallback URL을 연다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('카카오톡 미설치'));
    const { getByTestId } = await render(<HomeScreen />);
    const shouldStartLoad = getByTestId('home-webview').props.onShouldStartLoadWithRequest;
    const fallbackUrl = 'https://play.google.com/store/apps/details?id=com.kakao.talk';
    const kakaoIntentUrl = `intent://send#Intent;scheme=kakaolink;package=com.kakao.talk;S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end`;

    await act(async () => {
      expect(shouldStartLoad({ url: kakaoIntentUrl })).toBe(false);
    });

    expect(Linking.openURL).toHaveBeenLastCalledWith(fallbackUrl);
  });

  it('네이티브 기록 완료 요청을 받으면 메인 WebView를 지도 홈으로 새로 이동한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    await render(<HomeScreen />);

    await act(async () => {
      requestWebViewNavigation('/home');
    });

    expect(mockInjectJavaScript).toHaveBeenCalledWith(
      'window.location.replace("https://chapchap.example.com/home"); true;'
    );
  });

  it('외부 origin으로 향하는 네이티브 내부 이동 요청은 무시한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    await render(<HomeScreen />);

    await act(async () => {
      requestWebViewNavigation('https://evil.example.com');
    });

    expect(mockInjectJavaScript).not.toHaveBeenCalled();
  });

  it('Android 뒤로가기는 실제 WebView 기록이 있을 때만 WebView에서 처리한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.example.com';
    const { getByTestId } = await render(<HomeScreen />);

    expect(hardwareBackHandler?.(hardwareBackPressEvent)).toBe(false);
    expect(mockGoBack).not.toHaveBeenCalled();

    await act(async () => {
      await getByTestId('home-webview').props.onMessage({
        nativeEvent: {
          data: JSON.stringify({
            kind: 'event',
            type: 'routeChanged',
            payload: { pathname: '/home/shop/101' },
          }),
          url: 'https://chapchap.example.com/home/shop/101',
        },
      });
    });

    expect(hardwareBackHandler?.(hardwareBackPressEvent)).toBe(false);
    expect(mockGoBack).not.toHaveBeenCalled();

    await act(async () => {
      getByTestId('home-webview').props.onNavigationStateChange({
        canGoBack: true,
        url: 'https://chapchap.example.com/home/shop/101',
      });
    });

    expect(hardwareBackHandler?.(hardwareBackPressEvent)).toBe(true);
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
  it('분석 명령은 허용된 origin에서 검증된 값만 Firebase로 전달한다', async () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chapchap.kr/';
    const { getByTestId } = await render(<HomeScreen />);
    const command = { action: 'identify', userId: 123 };
    await act(async () => {
      for (const [url, payload] of [
        ['https://chapchap.kr/home', command],
        ['https://evil.example.com/', command],
        ['https://chapchap.kr/home', { ...command, email: 'private@example.com' }],
      ]) {
        await getByTestId('home-webview').props.onMessage({
          nativeEvent: {
            url,
            data: JSON.stringify({ kind: 'event', type: 'analyticsCommand', payload }),
          },
        });
      }
    });
    expect(handleAnalyticsCommand).toHaveBeenCalledTimes(1);
    expect(handleAnalyticsCommand).toHaveBeenCalledWith(command);
  });
});
