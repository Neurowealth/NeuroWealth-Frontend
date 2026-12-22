/** Holds at most one pending timeout; scheduling again replaces it (#1487). */
export function createSingleTimer() {
  let handle: ReturnType<typeof setTimeout> | undefined;

  const cancel = () => {
    if (handle !== undefined) clearTimeout(handle);
    handle = undefined;
  };

  return {
    cancel,
    schedule(callback: () => void, delayMs: number) {
      cancel();
      handle = setTimeout(() => {
        handle = undefined;
        callback();
      }, delayMs);
    },
  };
}
