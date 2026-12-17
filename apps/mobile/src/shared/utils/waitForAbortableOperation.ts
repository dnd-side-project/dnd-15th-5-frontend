export const createAbortError = () => {
  const error = new Error('요청이 취소되었습니다.');
  error.name = 'AbortError';
  return error;
};

/** 호출자의 대기를 취소합니다. 작업 자체의 취소 수명은 호출자가 관리합니다. */
export const waitForAbortableOperation = <T>(
  operation: Promise<T>,
  signal?: AbortSignal | null
): Promise<T> => {
  if (!signal) return operation;

  return new Promise((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    const onAbort = () => {
      cleanup();
      reject(createAbortError());
    };

    void operation.then(
      (value) => {
        cleanup();
        resolve(value);
      },
      (error: unknown) => {
        cleanup();
        reject(error);
      }
    );

    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort);
  });
};
