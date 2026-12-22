const COALESCE_MS = 300;

export const coalesce = (callback: () => void) => {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  return {
    cancel: () => clearTimeout(timeout),
    run: () => {
      timeout ??= setTimeout(() => {
        timeout = undefined;
        callback();
      }, COALESCE_MS);
    },
  };
};
