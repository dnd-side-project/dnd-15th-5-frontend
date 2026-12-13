import { render, screen } from '@testing-library/react';

import ReportPreferenceShareScreen from './ReportPreferenceShareScreen';

describe('ReportPreferenceShareScreen', () => {
  it('이미지 저장용 캡처에서는 WebView에서 깨지는 카드 그림자를 제외한다', () => {
    render(
      <ReportPreferenceShareScreen
        description="익숙한 동네와 단골 가게를 자주 찾아요."
        isPhotoCapture
        metrics={[]}
        nickname="이앤더"
        tags={['낮 활동파', '단골형', '규칙적']}
        title="동네 터줏대감"
        variant="local-regular"
      />
    );

    expect(screen.getByRole('article', { name: '동네 터줏대감 공유 카드' })).not.toHaveClass(
      'shadow-report-preference-share-card'
    );
  });
});
