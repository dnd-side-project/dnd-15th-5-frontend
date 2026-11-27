import { isLocalAnalyticsHost } from './collectionPolicy';

describe('로컬 분석 수집 차단', () => {
  it.each([
    '',
    'localhost',
    'LOCALHOST',
    'app.localhost',
    'chapchap.local',
    '127.0.0.1',
    '0.0.0.0',
    '[::1]',
    '10.0.0.2',
    '192.168.0.2',
    '172.16.0.1',
    '172.31.255.1',
    '169.254.0.1',
    '[fd00::1]',
    '[fe80::1]',
  ])('%s에서는 수집하지 않는다', (host) => {
    expect(isLocalAnalyticsHost(host)).toBe(true);
  });

  it.each(['chapchap.kr', 'www.chapchap.kr', '172.15.0.1', '172.32.0.1'])(
    '%s는 로컬로 분류하지 않는다',
    (host) => {
      expect(isLocalAnalyticsHost(host)).toBe(false);
    }
  );
});
