import { useEffect } from 'react';

import type { RefObject } from 'react';

const FOCUSABLE_ELEMENT_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

type UseFocusTrapOptions = {
  enabled?: boolean;
  initialFocusSelector?: string;
  onEscape?: () => void;
  /** true이면 배경 포커스를 가져오고 내부 Tab을 순환시킵니다. false이면 기본 Tab 순서를 허용합니다. */
  captureOutsideFocus?: boolean;
  /** 해제 시 마운트 당시 포커스로 복원합니다. 호출자가 최신 트리거를 관리하면 false로 지정합니다. */
  restoreFocus?: boolean;
};

/**
 * 컨테이너 안에서 키보드 포커스를 순환시키고 해제 시 기존 포커스를 복원합니다.
 *
 * @param containerRef - 포커스를 가둘 컨테이너 요소의 ref입니다.
 * @param options - 활성화 여부, 초기 포커스, Escape 동작과 배경 포커스·복원 정책입니다.
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  {
    enabled = true,
    initialFocusSelector,
    onEscape,
    captureOutsideFocus = true,
    restoreFocus = true,
  }: UseFocusTrapOptions = {}
) {
  useEffect(() => {
    if (!enabled) return;
    const container = containerRef.current;
    const previouslyFocusedElement =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const getFocusableElements = () =>
      container
        ? Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_ELEMENT_SELECTOR))
        : [];

    const initialFocusElement =
      (initialFocusSelector ? container?.querySelector<HTMLElement>(initialFocusSelector) : null) ??
      getFocusableElements()[0];
    initialFocusElement?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onEscape?.();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      if (!captureOutsideFocus && !container?.contains(document.activeElement)) return;

      const focusableElements = getFocusableElements();
      const firstFocusableElement = focusableElements[0];
      const lastFocusableElement = focusableElements.at(-1);

      if (!firstFocusableElement || !lastFocusableElement) {
        event.preventDefault();
        return;
      }

      if (!focusableElements.some((element) => element === document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? lastFocusableElement : firstFocusableElement).focus();
        return;
      }

      if (!captureOutsideFocus) return;

      if (event.shiftKey && document.activeElement === firstFocusableElement) {
        event.preventDefault();
        lastFocusableElement.focus();
        return;
      }

      if (!event.shiftKey && document.activeElement === lastFocusableElement) {
        event.preventDefault();
        firstFocusableElement.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (restoreFocus) previouslyFocusedElement?.focus();
    };
  }, [containerRef, enabled, initialFocusSelector, onEscape, captureOutsideFocus, restoreFocus]);
}
