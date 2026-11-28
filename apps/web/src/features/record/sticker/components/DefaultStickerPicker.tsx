import { useState } from 'react';

import { getStickerFlowLayout } from '@/features/record/sticker/constants';
import { CheckIcon } from '@/shared/assets/icons';
import {
  DEFAULT_STICKER_CATEGORIES,
  DEFAULT_STICKERS,
} from '@/shared/assets/images/ios-stickers/catalog';
import type {
  DefaultSticker,
  DefaultStickerCategory,
} from '@/shared/assets/images/ios-stickers/catalog';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import { isNativeApp } from '@/shared/lib/bridge';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { CategoryChip } from '@/shared/ui/category-chip';

import StickerFlowHeader from './StickerFlowHeader';

type DefaultStickerPickerProps = {
  initialSticker?: DefaultSticker | null;
  onClose: () => void;
  closeButtonLabel?: string;
  onConfirm: (sticker: DefaultSticker) => void;
  isProcessing: boolean;
  error: string;
};

export default function DefaultStickerPicker({
  initialSticker,
  onClose,
  closeButtonLabel,
  onConfirm,
  isProcessing,
  error,
}: DefaultStickerPickerProps) {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.stickerChoose);
  const layout = getStickerFlowLayout(isNativeApp());
  const [category, setCategory] = useState<DefaultStickerCategory>(
    initialSticker?.category ?? '카페'
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSticker === null ? null : (initialSticker?.id ?? 'coffee')
  );
  const stickers = DEFAULT_STICKERS.filter((sticker) => sticker.category === category);
  const selectedSticker = stickers.find((sticker) => sticker.id === selectedId);

  const handleCategoryChange = (nextCategory: DefaultStickerCategory) => {
    setCategory(nextCategory);
    setSelectedId(null);
  };

  return (
    <section className="flex min-h-dvh flex-col bg-neutral-00 text-neutral-700">
      <header className={cn('relative shrink-0', layout.defaultHeaderHeight)}>
        <StickerFlowHeader onClose={onClose} closeButtonLabel={closeButtonLabel} />
      </header>

      <h1 data-analytics-public="" className="mx-4 mt-2.5 text-heading-01-bold">
        스티커를 골라주세요
      </h1>

      <div
        data-analytics-public=""
        role="group"
        aria-label="스티커 카테고리"
        inert={isProcessing}
        className="mt-9 flex gap-2 overflow-x-auto px-4 py-0.5"
      >
        {DEFAULT_STICKER_CATEGORIES.map((item) => (
          <CategoryChip
            key={item}
            selected={category === item}
            onSelectedChange={(selected) => selected && handleCategoryChange(item)}
            className="h-8.5 px-4"
          >
            {item}
          </CategoryChip>
        ))}
      </div>

      <div
        data-analytics-public=""
        role="group"
        aria-label={`${category} 스티커`}
        inert={isProcessing}
        className="mt-7.5 grid grid-cols-4 gap-x-3.5 gap-y-4 px-4"
      >
        {stickers.map((sticker) => {
          const isSelected = selectedId === sticker.id;
          return (
            <button
              data-analytics-public=""
              key={sticker.id}
              type="button"
              aria-label={`${sticker.name} 스티커`}
              aria-pressed={isSelected}
              onClick={() => setSelectedId(sticker.id)}
              className={cn(
                'relative flex h-21 items-center justify-center rounded-16 border bg-primary-50',
                isSelected ? 'border-primary-500' : 'border-transparent'
              )}
            >
              {/* NOTE: 사용자 사진이 아닌 앱에 포함된 기본 스티커만 Replay에 공개한다. */}
              <img
                data-analytics-public=""
                src={sticker.image}
                alt=""
                className="size-9 object-contain"
              />
              {isSelected && (
                <span className="absolute top-2 right-2 grid size-4.5 place-items-center rounded-full bg-primary-500 text-neutral-00">
                  <CheckIcon aria-hidden="true" className="h-2 w-2.5" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {stickers.length === 0 && (
        <p role="status" className="px-4 py-10 text-center text-body-02-regular text-neutral-500">
          준비 중인 스티커예요
        </p>
      )}

      <footer className="mt-auto px-5 pt-8 pb-[max(32px,env(safe-area-inset-bottom))]">
        {error && (
          <p role="alert" className="mb-4 text-body-02-regular text-red">
            {error}
          </p>
        )}
        <Button
          data-analytics-id="record.sticker.confirm"
          data-analytics-public=""
          isLoading={isProcessing}
          disabled={!selectedSticker}
          onClick={() => selectedSticker && onConfirm(selectedSticker)}
        >
          이 스티커로 기록하기
        </Button>
      </footer>
    </section>
  );
}
