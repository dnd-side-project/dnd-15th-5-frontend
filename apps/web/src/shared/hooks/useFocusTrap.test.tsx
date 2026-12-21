import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';

import { useFocusTrap } from './useFocusTrap';

type TestDialogProps = {
  onEscape?: () => void;
  hasStaticInitialFocus?: boolean;
  captureOutsideFocus?: boolean;
};

function TestDialog({
  onEscape,
  hasStaticInitialFocus = false,
  captureOutsideFocus,
}: TestDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(containerRef, {
    initialFocusSelector: '[data-initial]',
    onEscape,
    captureOutsideFocus,
  });

  return (
    <div ref={containerRef}>
      <button type="button">첫 번째</button>
      {hasStaticInitialFocus ? (
        <section tabIndex={-1} data-initial aria-label="초기 포커스">
          내용
        </section>
      ) : (
        <button type="button" data-initial>
          초기 포커스
        </button>
      )}
      <button type="button">마지막</button>
    </div>
  );
}

describe('useFocusTrap', () => {
  it.each([
    { shift: false, target: '첫 번째' },
    { shift: true, target: '마지막' },
  ])(
    '탭 순환 대상이 아닌 초기 요소에서 Tab 이동을 내부로 제한한다 ($shift)',
    async ({ shift, target }) => {
      const user = userEvent.setup();
      render(
        <>
          <TestDialog hasStaticInitialFocus />
          <button>바깥 버튼</button>
        </>
      );
      expect(screen.getByRole('region', { name: '초기 포커스' })).toHaveFocus();

      await user.tab({ shift });

      expect(screen.getByRole('button', { name: target })).toHaveFocus();
    }
  );

  it('비모달 시트는 내부 초기 포커스를 처리하되 배경의 Tab과 Shift+Tab을 가로채지 않는다', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TestDialog hasStaticInitialFocus captureOutsideFocus={false} />
        <button>배경 첫 번째</button>
        <button>배경 두 번째</button>
      </>
    );
    await user.tab();
    expect(screen.getByRole('button', { name: /^첫 번째$/ })).toHaveFocus();

    screen.getByRole('button', { name: '배경 첫 번째' }).focus();
    await user.tab();
    expect(screen.getByRole('button', { name: '배경 두 번째' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: '배경 첫 번째' })).toHaveFocus();
  });

  it.each([
    { shift: false, initialTarget: '첫 번째', outsideTarget: '배경 다음' },
    { shift: true, initialTarget: '마지막', outsideTarget: '배경 이전' },
  ])(
    '비모달 시트는 초기 포커스 처리 후 경계에서 배경으로 이동한다 ($shift)',
    async ({ shift, initialTarget, outsideTarget }) => {
      const user = userEvent.setup();
      render(
        <>
          <button>배경 이전</button>
          <TestDialog hasStaticInitialFocus captureOutsideFocus={false} />
          <button>배경 다음</button>
        </>
      );
      await user.tab({ shift });
      expect(screen.getByRole('button', { name: initialTarget })).toHaveFocus();

      screen.getByRole('button', { name: shift ? '첫 번째' : '마지막' }).focus();
      await user.tab({ shift });

      expect(screen.getByRole('button', { name: outsideTarget })).toHaveFocus();
    }
  );

  it('초기 요소에 포커스하고 Tab 포커스를 컨테이너 안에서 순환시킨다', () => {
    render(<TestDialog />);

    expect(screen.getByRole('button', { name: '초기 포커스' })).toHaveFocus();

    screen.getByRole('button', { name: '마지막' }).focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(screen.getByRole('button', { name: '첫 번째' })).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('button', { name: '마지막' })).toHaveFocus();
  });

  it('Escape 동작을 실행하고 해제 시 기존 포커스를 복원한다', () => {
    const onEscape = jest.fn();
    const outsideButton = document.createElement('button');
    document.body.append(outsideButton);
    outsideButton.focus();

    const { unmount } = render(<TestDialog onEscape={onEscape} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledTimes(1);

    unmount();
    expect(outsideButton).toHaveFocus();
    outsideButton.remove();
  });
});
