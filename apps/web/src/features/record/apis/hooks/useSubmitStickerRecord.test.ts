import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { AxiosError } from 'axios';
import { createElement, type ReactNode } from 'react';

import { findStickers, upload } from '@/features/record/apis/clients';
import { recordAnalytics } from '@/shared/lib/analytics/record/recordAnalytics';

import { useSubmitStickerRecord } from './useSubmitStickerRecord';

const setup = () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client, children });
  return renderHook(useSubmitStickerRecord, { wrapper });
};

const mockCreate = jest.fn();
jest.mock('@/shared/lib/analytics/record/recordAnalytics', () => ({
  getRecordAnalyticsSessionId: () => 'a6ef01b2-c347-401a-9dbc-25d68dc77042',
  recordAnalytics: jest.fn(),
}));
jest.mock('@/features/record/apis/clients', () => ({ upload: jest.fn(), findStickers: jest.fn() }));
jest.mock('@/features/record/apis/hooks/useCreateConsumptionMutation', () => ({
  useCreateConsumptionMutation: () => ({ createConsumptionAsync: mockCreate }),
}));
const image = new Blob(['sticker'], { type: 'image/png' });
const draft = {
  shop: {
    id: 'google-01',
    name: '카페',
    address: '서울',
    latitude: 37.5,
    longitude: 127,
    photoUrl: null,
  },
  visitDateTime: { date: new Date(2020, 6, 25), period: 'afternoon' as const },
  amount: '',
  memo: '',
  category: '카페' as const,
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(upload).mockResolvedValue({ data: { imageId: 42 } });
  jest
    .mocked(findStickers)
    .mockResolvedValue({ data: [{ category: '카페', name: '커피', stickerItemId: 173 }] });
  mockCreate.mockResolvedValue({ data: { consumptionId: 1 } });
});

it('기본 이모지는 카테고리·이름으로 서버 ID를 찾아 업로드 없이 등록한다', async () => {
  jest.mocked(findStickers).mockResolvedValueOnce({
    data: [
      { category: '음식점', name: '커피', stickerItemId: 24 },
      { category: '카페', name: '커피', stickerItemId: 934 },
    ],
  });
  const { result } = setup();
  await act(async () =>
    result.current.submit(
      { source: 'default', category: '카페', name: '커피' },
      { ...draft, receiptImageId: 15 }
    )
  );
  expect(findStickers).toHaveBeenCalledWith(undefined, expect.any(AbortSignal));
  expect(upload).not.toHaveBeenCalled();
  expect(mockCreate).toHaveBeenCalledWith(
    expect.objectContaining({ stickerItemId: 934, receiptImageId: 15, category: '카페' })
  );
  expect(mockCreate.mock.calls[0][0]).not.toHaveProperty('imageId');
});

it.each([
  { data: [] },
  { data: [{ category: '카페', name: '커피', stickerItemId: 0 }] },
  {
    data: [
      { category: '카페', name: '커피', stickerItemId: 1 },
      { category: '카페', name: '커피', stickerItemId: 2 },
    ],
  },
])('서버 목록에 없거나 ID를 특정할 수 없는 이모지는 저장하지 않는다', async ({ data }) => {
  jest.mocked(findStickers).mockResolvedValueOnce({ data });
  const { result } = setup();
  await act(async () =>
    result.current.submit({ source: 'default', category: '카페', name: '커피' }, draft)
  );
  expect(upload).not.toHaveBeenCalled();
  expect(mockCreate).not.toHaveBeenCalled();
  expect(result.current.submitError).toContain('서버 목록');
});

it('목록에서 선택한 이모지를 찾지 못하면 재시도 시 최신 목록을 요청한다', async () => {
  jest.mocked(findStickers).mockResolvedValueOnce({ data: [] });
  const { result } = setup();
  const media = { source: 'default' as const, category: '카페' as const, name: '커피' };

  await act(async () => result.current.submit(media, draft));
  expect(result.current.submitError).toContain('서버 목록');
  expect(mockCreate).not.toHaveBeenCalled();

  await act(async () => result.current.submit(media, draft));
  expect(findStickers).toHaveBeenCalledTimes(2);
  expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ stickerItemId: 173 }));
});

it('목록 조회 실패 시 이모지를 이미지 업로드로 대체하지 않고 재시도한다', async () => {
  jest.mocked(findStickers).mockRejectedValueOnce(new Error('목록 조회 실패'));
  const { result } = setup();
  const media = { source: 'default' as const, category: '카페' as const, name: '커피' };
  await act(async () => result.current.submit(media, draft));
  expect(result.current.submitError).toBe('목록 조회 실패');
  expect(mockCreate).not.toHaveBeenCalled();
  await act(async () => result.current.submit(media, draft));
  expect(upload).not.toHaveBeenCalled();
  expect(mockCreate).toHaveBeenCalledTimes(1);
});

it('기본 이모지는 이모지 카테고리로 ID를 찾고 변경한 소비 카테고리로 저장한다', async () => {
  jest
    .mocked(findStickers)
    .mockResolvedValueOnce({ data: [{ category: '운동', name: '근육', stickerItemId: 51 }] });
  const { result } = setup();
  await act(async () =>
    result.current.submit({ source: 'default', category: '운동', name: '근육' }, draft)
  );
  expect(result.current.submitError).toBe('');
  expect(upload).not.toHaveBeenCalled();
  expect(mockCreate).toHaveBeenCalledWith(
    expect.objectContaining({ stickerItemId: 51, category: '카페' })
  );
});

it('가공된 PNG를 먼저 업로드하고 imageId와 OCR ID를 최종 등록에 전달한다', async () => {
  const { result } = setup();
  await act(async () =>
    result.current.submit(
      { source: 'photo', image },
      {
        ...draft,
        receiptImageId: 15,
        amount: '33000',
        memo: '방문',
        purchaseTime: '11:20:00',
      }
    )
  );
  expect(upload).toHaveBeenCalledWith(
    { image: expect.any(File) },
    undefined,
    expect.any(AbortSignal)
  );
  const file = jest.mocked(upload).mock.calls[0][0]?.image;
  expect(file).toMatchObject({ name: 'sticker.png', type: 'image/png', size: image.size });
  expect(mockCreate).toHaveBeenCalledWith(
    expect.objectContaining({
      imageId: 42,
      receiptImageId: 15,
      amount: 33000,
      memo: '방문',
      purchaseTime: '11:20:00',
    })
  );
  expect(mockCreate.mock.calls[0][0]).not.toHaveProperty('stickerItemId');
  expect(result.current.isSubmitting).toBe(false);
});

it('업로드 실패 시 등록을 호출하지 않고 같은 이미지로 재시도할 수 있다', async () => {
  jest
    .mocked(upload)
    .mockRejectedValueOnce({ response: { data: { message: '저장소 연결 실패' } } });
  const { result } = setup();
  await act(async () => result.current.submit({ source: 'photo', image }, draft));
  expect(mockCreate).not.toHaveBeenCalled();
  expect(result.current.submitError).toBe('저장소 연결 실패');
  await act(async () => result.current.submit({ source: 'photo', image }, draft));
  expect(upload).toHaveBeenCalledTimes(2);
  expect(mockCreate).toHaveBeenCalledTimes(1);
});

it('업로드 성공 후 등록만 실패하면 같은 이미지 ID로 재시도한다', async () => {
  mockCreate.mockRejectedValueOnce(new Error('저장에 실패했어요'));
  jest.mocked(upload).mockResolvedValueOnce({ data: { imageId: 41 } });
  const { result } = setup();
  await act(async () => result.current.submit({ source: 'photo', image }, draft));
  await act(async () => result.current.submit({ source: 'photo', image }, draft));
  expect(upload).toHaveBeenCalledTimes(1);
  expect(mockCreate.mock.calls.map(([request]) => request.imageId)).toEqual([41, 41]);
});

it.each(['CONSUMPTION021', 'CONSUMPTION023'])(
  '%s를 받으면 캐시된 이미지 ID를 폐기하고 다음 제출에서 재업로드한다',
  async (code) => {
    mockCreate.mockRejectedValueOnce({ response: { data: { code } } });
    jest.mocked(upload).mockResolvedValueOnce({ data: { imageId: 41 } });
    const { result } = setup();
    const media = { source: 'photo' as const, image };

    await act(async () => result.current.submit(media, draft));
    expect(upload).toHaveBeenCalledTimes(1);

    await act(async () => result.current.submit(media, draft));
    expect(upload).toHaveBeenCalledTimes(2);
    expect(mockCreate.mock.calls.map(([request]) => request.imageId)).toEqual([41, 42]);
    expect(result.current.submitError).toBe('');
  }
);

it('타임아웃 뒤 만료 시각이 지나도 같은 ID를 쓰고 이미 연결된 응답이 오면 추가 제출을 막는다', async () => {
  const startedAt = Date.now();
  const expiresAt = startedAt + 60_000;
  const now = jest.spyOn(Date, 'now').mockReturnValue(startedAt);
  jest.mocked(upload).mockResolvedValueOnce({
    data: { imageId: 41, expiresAt: new Date(expiresAt).toISOString() },
  });
  mockCreate
    .mockRejectedValueOnce(new AxiosError('timeout', 'ECONNABORTED'))
    .mockRejectedValueOnce({ response: { status: 409, data: { code: 'CONSUMPTION022' } } });
  const { result } = setup();
  const { submit } = result.current;
  const media = { source: 'photo' as const, image };

  try {
    await act(async () => result.current.submit(media, draft));
    now.mockReturnValue(expiresAt + 1);

    await act(async () => result.current.submit(media, draft));
    expect(result.current.isSubmitBlocked).toBe(true);
    expect(result.current.isSubmitting).toBe(false);
    expect(result.current.submitError).toContain('기록 목록에서 저장 여부를 확인');

    await act(async () => submit(media, draft));
    expect(upload).toHaveBeenCalledTimes(1);
    expect(mockCreate.mock.calls.map(([request]) => request.imageId)).toEqual([41, 41]);
  } finally {
    now.mockRestore();
  }
});

it.each([
  { description: '사진을 바꾸면', replacement: new Blob(['new'], { type: 'image/png' }) },
  {
    description: '서버 만료 시각이 지났으면',
    replacement: image,
    expiresAt: new Date(0).toISOString(),
  },
])('등록 실패 후 $description 새 이미지를 업로드한다', async ({ replacement, expiresAt }) => {
  mockCreate.mockRejectedValueOnce(new Error('저장에 실패했어요'));
  jest.mocked(upload).mockResolvedValueOnce({ data: { imageId: 41, expiresAt } });
  const { result } = setup();
  await act(async () => result.current.submit({ source: 'photo', image }, draft));
  await act(async () => result.current.submit({ source: 'photo', image: replacement }, draft));
  expect(upload).toHaveBeenCalledTimes(2);
  expect(mockCreate.mock.calls.map(([request]) => request.imageId)).toEqual([41, 42]);
});

it('기본 스티커 저장 재시도에서 서버 카탈로그 캐시를 사용한다', async () => {
  mockCreate.mockRejectedValueOnce(new Error('저장에 실패했어요'));
  const { result } = setup();
  const media = { source: 'default' as const, category: '카페' as const, name: '커피' };
  await act(async () => result.current.submit(media, draft));
  await act(async () => result.current.submit(media, draft));
  expect(findStickers).toHaveBeenCalledTimes(1);
  expect(mockCreate).toHaveBeenCalledTimes(2);
});

it('스티커 선택 중 시작한 목록 요청을 저장 시 공유한다', async () => {
  let resolveCatalog!: (value: Awaited<ReturnType<typeof findStickers>>) => void;
  jest.mocked(findStickers).mockReturnValueOnce(
    new Promise((resolve) => {
      resolveCatalog = resolve;
    })
  );
  const { result } = setup();
  const media = { source: 'default' as const, category: '카페' as const, name: '커피' };
  let submission!: Promise<void>;

  act(() => {
    result.current.prefetchDefaultStickers();
    submission = result.current.submit(media, draft);
  });
  expect(findStickers).toHaveBeenCalledTimes(1);
  expect(mockCreate).not.toHaveBeenCalled();

  await act(async () => {
    resolveCatalog({ data: [{ category: '카페', name: '커피', stickerItemId: 173 }] });
    await submission;
  });
  expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ stickerItemId: 173 }));
});

it('연속 클릭은 업로드와 등록을 중복해서 실행하지 않는다', async () => {
  let finish!: (response: { data: { imageId: number } }) => void;
  jest.mocked(upload).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  const { result } = setup();
  let task!: Promise<void>;
  act(() => {
    task = result.current.submit({ source: 'photo', image }, draft);
  });
  await act(async () => result.current.submit({ source: 'photo', image }, draft));
  expect(upload).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish({ data: { imageId: 42 } });
    await task;
  });
  expect(mockCreate).toHaveBeenCalledTimes(1);
});

it('화면을 떠나면 업로드 요청을 취소하고 늦은 결과로 기록을 등록하지 않는다', async () => {
  let finish!: (response: { data: { imageId: number } }) => void;
  jest.mocked(upload).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  const { result, unmount } = setup();
  let task!: Promise<void>;
  act(() => {
    task = result.current.submit({ source: 'photo', image }, draft);
  });
  const signal = jest.mocked(upload).mock.calls[0][2];
  unmount();
  await act(async () => {
    finish({ data: { imageId: 42 } });
    await task;
  });
  expect(signal?.aborted).toBe(true);
  expect(mockCreate).not.toHaveBeenCalled();
});

it.each([
  new Blob([], { type: 'image/png' }),
  new Blob(['gif'], { type: 'image/gif' }),
  new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' }),
])('업로드 제약을 벗어난 이미지는 서버로 보내지 않는다', async (invalidImage) => {
  const { result } = setup();
  await act(async () => result.current.submit({ source: 'photo', image: invalidImage }, draft));
  expect(upload).not.toHaveBeenCalled();
  expect(result.current.submitError).not.toBe('');
});

it('업로드·저장 실패는 코드로 수집하고 원문이나 입력값을 전송하지 않는다', async () => {
  jest.mocked(upload).mockRejectedValueOnce({ code: 'ERR_NETWORK', message: 'private input' });
  const { result } = setup();
  await act(() => result.current.submit({ source: 'photo', image }, draft));
  expect(recordAnalytics).toHaveBeenCalledWith(
    { operation: 'failed', errorType: 'network' },
    'a6ef01b2-c347-401a-9dbc-25d68dc77042'
  );
  expect(mockCreate).not.toHaveBeenCalled();
  jest.mocked(recordAnalytics).mockClear();
  mockCreate.mockRejectedValueOnce({ response: { status: 500, data: { message: 'private' } } });
  await act(() => result.current.submit({ source: 'photo', image }, draft));
  expect(recordAnalytics).toHaveBeenCalledWith(
    { operation: 'failed', errorType: 'server' },
    'a6ef01b2-c347-401a-9dbc-25d68dc77042'
  );
});
