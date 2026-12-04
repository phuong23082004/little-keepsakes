import { useRef, useCallback } from 'react';

/**
 * Phát hiện thao tác chạm 2 lần (double-tap trên mobile) hoặc nhấp đúp (desktop)
 * mà không bị kích hoạt nhầm khi người dùng cuộn màn hình.
 */
export function useDoubleTap<T>(onDoubleTap: (payload: T) => void, delayMs = 340) {
  const lastTapRef = useRef<{ key: string; time: number } | null>(null);

  return useCallback(
    (key: string, payload: T) => {
      const now = Date.now();
      const prev = lastTapRef.current;
      if (prev && prev.key === key && now - prev.time <= delayMs) {
        lastTapRef.current = null;
        onDoubleTap(payload);
        return true;
      }
      lastTapRef.current = { key, time: now };
      return false;
    },
    [onDoubleTap, delayMs]
  );
}
