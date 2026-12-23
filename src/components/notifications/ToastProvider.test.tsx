import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { ToastProvider, useToast } from './ToastProvider';

const MIN_DURATION = 3000;
const MAX_DURATION = 6000;
const DEFAULT_DURATION = 4500;

type ToastApi = ReturnType<typeof useToast>;

function setup() {
  const apiRef: { current: ToastApi | null } = { current: null };

  function Capture() {
    apiRef.current = useToast();
    return null;
  }

  const utils = render(
    <ToastProvider>
      <Capture />
    </ToastProvider>,
  );

  return {
    ...utils,
    get api(): ToastApi {
      if (!apiRef.current) throw new Error('useToast not captured');
      return apiRef.current;
    },
  };
}

describe('ToastProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('clampDuration edge values', () => {
    it('clamps durations below MIN_DURATION up to MIN_DURATION', () => {
      const { api } = setup();

      act(() => {
        api.showToast({ message: 'too short', duration: 100 });
      });

      expect(screen.getByText('too short')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(MIN_DURATION - 1);
      });
      expect(screen.getByText('too short')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByText('too short')).not.toBeInTheDocument();
    });

    it('clamps durations above MAX_DURATION down to MAX_DURATION', () => {
      const { api } = setup();

      act(() => {
        api.showToast({ message: 'too long', duration: 999999 });
      });

      expect(screen.getByText('too long')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(MAX_DURATION - 1);
      });
      expect(screen.getByText('too long')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByText('too long')).not.toBeInTheDocument();
    });

    it('uses DEFAULT_DURATION when duration is undefined', () => {
      const { api } = setup();

      act(() => {
        api.showToast({ message: 'default duration' });
      });

      expect(screen.getByText('default duration')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(DEFAULT_DURATION - 1);
      });
      expect(screen.getByText('default duration')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByText('default duration')).not.toBeInTheDocument();
    });

    it('respects in-range durations without clamping', () => {
      const { api } = setup();
      const inRange = 4000;

      act(() => {
        api.showToast({ message: 'in range', duration: inRange });
      });

      expect(screen.getByText('in range')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(inRange - 1);
      });
      expect(screen.getByText('in range')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByText('in range')).not.toBeInTheDocument();
    });

    it('treats exact boundary values as valid', () => {
      const { api } = setup();

      act(() => {
        api.showToast({ message: 'at min', duration: MIN_DURATION });
        api.showToast({ message: 'at max', duration: MAX_DURATION });
      });

      expect(screen.getByText('at min')).toBeInTheDocument();
      expect(screen.getByText('at max')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(MIN_DURATION);
      });
      expect(screen.queryByText('at min')).not.toBeInTheDocument();
      expect(screen.getByText('at max')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(MAX_DURATION - MIN_DURATION);
      });
      expect(screen.queryByText('at max')).not.toBeInTheDocument();
    });
  });

  describe('queue eviction and limit', () => {
    it('evicts oldest toasts when exceeding the default limit', () => {
      const { api } = setup();
      const limit = api.limit ?? 3;

      act(() => {
        for (let i = 0; i < limit + 2; i++) {
          api.showToast({ message: `toast-${i}`, duration: MAX_DURATION });
        }
      });

      // Oldest two should have been evicted
      expect(screen.queryByText('toast-0')).not.toBeInTheDocument();
      expect(screen.queryByText('toast-1')).not.toBeInTheDocument();

      // The most recent `limit` toasts remain
      for (let i = 2; i < limit + 2; i++) {
        expect(screen.getByText(`toast-${i}`)).toBeInTheDocument();
      }
    });

    it('never renders more than `limit` toasts at once', () => {
      const { api } = setup();
      const limit = api.limit ?? 3;

      act(() => {
        for (let i = 0; i < limit * 3; i++) {
          api.showToast({ message: `bulk-${i}`, duration: MAX_DURATION });
        }
      });

      const rendered = screen.getAllByText(/^bulk-/);
      expect(rendered.length).toBeLessThanOrEqual(limit);
      expect(rendered.length).toBe(limit);
    });

    it('clamps setLimit to a minimum of 1', () => {
      const { api } = setup();

      act(() => {
        api.setLimit(0);
      });
      expect(api.limit).toBe(1);

      act(() => {
        api.setLimit(-5);
      });
      expect(api.limit).toBe(1);
    });

    it('trims existing toasts when setLimit is reduced', () => {
      const { api } = setup();

      act(() => {
        api.setLimit(5);
      });

      act(() => {
        for (let i = 0; i < 5; i++) {
          api.showToast({ message: `trim-${i}`, duration: MAX_DURATION });
        }
      });

      expect(screen.getAllByText(/^trim-/).length).toBe(5);

      act(() => {
        api.setLimit(2);
      });

      const remaining = screen.getAllByText(/^trim-/);
      expect(remaining.length).toBe(2);
      // The newest toasts are kept
      expect(screen.getByText('trim-3')).toBeInTheDocument();
      expect(screen.getByText('trim-4')).toBeInTheDocument();
      expect(screen.queryByText('trim-0')).not.toBeInTheDocument();
    });
  });

  describe('manual dismiss', () => {
    it('removes a toast when its close button is clicked', () => {
      const { api } = setup();

      act(() => {
        api.showToast({ message: 'dismiss me', duration: MAX_DURATION });
      });

      expect(screen.getByText('dismiss me')).toBeInTheDocument();

      const closeButton = screen.getByRole('button', { name: /close|dismiss/i });
      fireEvent.click(closeButton);

      expect(screen.queryByText('dismiss me')).not.toBeInTheDocument();
    });

    it('does not auto-dismiss a manually dismissed toast later', () => {
      const { api } = setup();

      act(() => {
        api.showToast({ message: 'manual', duration: MIN_DURATION });
      });

      const closeButton = screen.getByRole('button', { name: /close|dismiss/i });
      fireEvent.click(closeButton);

      expect(screen.queryByText('manual')).not.toBeInTheDocument();

      // Advancing timers should not throw or resurrect the toast
      act(() => {
        vi.advanceTimersByTime(MAX_DURATION);
      });
      expect(screen.queryByText('manual')).not.toBeInTheDocument();
    });
  });

  describe('useToast outside provider', () => {
    it('throws when used outside a ToastProvider', () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

      function Orphan() {
        useToast();
        return null;
      }

      expect(() => render(<Orphan />)).toThrow();

      consoleError.mockRestore();
    });
  });
});