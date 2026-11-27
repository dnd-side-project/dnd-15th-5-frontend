/** 운영 빌드 산출물을 로컬에서 열어도 테스트 이벤트를 전송하지 않는다. */
export const isLocalAnalyticsHost = (hostname: string) => {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '::1' ||
    host === '::' ||
    /^(?:0|10|127)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(?:1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^(?:fc|fd|fe[89ab])[0-9a-f]*:/.test(host)
  );
};
