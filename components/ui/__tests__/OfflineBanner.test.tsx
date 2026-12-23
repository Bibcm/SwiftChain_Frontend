/**
 * OfflineBanner component tests
 *
 * The banner is exercised through its real architecture:
 *   OfflineBanner (Component) → useOffline (Hook) → networkService (Service)
 *
 * Only the service boundary (the backend connectivity check) is mocked, so the
 * 1-second auto-dismiss behaviour is tested end-to-end rather than stubbed at
 * the hook.
 */

import React from 'react';
import { render, screen, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import OfflineBanner from '@/components/ui/OfflineBanner';
import { networkService } from '@/services/networkService';

jest.mock('@/services/networkService', () => ({
  networkService: {
    getIsOnline: jest.fn(),
    checkConnectivity: jest.fn(),
  },
}));

const mockedNetworkService = networkService as jest.Mocked<typeof networkService>;

/** Resolves once all pending microtasks have flushed (safe under fake timers). */
const flushMicrotasks = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

describe('OfflineBanner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockedNetworkService.checkConnectivity.mockResolvedValue(true);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders nothing while online and no success flash is pending', () => {
    mockedNetworkService.getIsOnline.mockReturnValue(true);

    const { container } = render(<OfflineBanner />);

    expect(container).toBeEmptyDOMElement();
  });

  it('shows the offline message while disconnected', () => {
    mockedNetworkService.getIsOnline.mockReturnValue(false);

    render(<OfflineBanner />);

    expect(screen.getByRole('status')).toHaveTextContent(/currently offline/i);
  });

  it('shows the "Back Online!" success state after a verified reconnect', async () => {
    mockedNetworkService.getIsOnline.mockReturnValue(false);
    render(<OfflineBanner />);

    expect(screen.getByRole('status')).toHaveTextContent(/currently offline/i);

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await flushMicrotasks();
    });

    expect(mockedNetworkService.checkConnectivity).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(/back online!/i);
  });

  it('unmounts within 1 second of reconnection', async () => {
    mockedNetworkService.getIsOnline.mockReturnValue(false);
    const { container } = render(<OfflineBanner />);

    // Start offline.
    expect(screen.getByRole('status')).toHaveTextContent(/currently offline/i);

    // Reconnect — the interface is reachable again.
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await flushMicrotasks();
    });

    expect(screen.getByRole('status')).toHaveTextContent(/back online!/i);

    // Just before the 1 second deadline the banner is still mounted.
    act(() => {
      jest.advanceTimersByTime(999);
    });
    expect(screen.getByRole('status')).toBeInTheDocument();

    // At the 1 second mark it must be gone from the DOM.
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });

  it('stays offline when the backend reachability check fails', async () => {
    mockedNetworkService.getIsOnline.mockReturnValue(false);
    mockedNetworkService.checkConnectivity.mockResolvedValue(false);

    render(<OfflineBanner />);

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await flushMicrotasks();
    });

    expect(screen.getByRole('status')).toHaveTextContent(/currently offline/i);

    // No success flash timer should have been scheduled.
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('status')).toHaveTextContent(/currently offline/i);
  });
});

describe('OfflineBanner with the real useOffline hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    (mockedNetworkService.getIsOnline as jest.Mock).mockReturnValue(true);
    (mockedNetworkService.checkConnectivity as jest.Mock).mockResolvedValue(
      true
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the offline banner immediately on disconnect, then the "Back Online!" state promptly on reconnect', async () => {
    const { container } = render(<OfflineBanner />);

    expect(container).toBeEmptyDOMElement();

    // Disconnect: the banner must appear immediately, with no backend
    // verification gating it.
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      /currently offline/i
    );
    expect(mockedNetworkService.checkConnectivity).not.toHaveBeenCalled();

    // Reconnect: once the backend reachability check resolves, the banner
    // must switch to the success state promptly (within the 1-second
    // acceptance margin).
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await flushMicrotasks();
    });

    expect(mockedNetworkService.checkConnectivity).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(/back online!/i);
  });

  it('keeps the "Back Online!" success state for 1 second, then fully unmounts the banner', async () => {
    const { container } = render(<OfflineBanner />);

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await flushMicrotasks();
    });

    expect(screen.getByRole('status')).toHaveTextContent(/back online!/i);

    // Still visible just before the 1-second mark...
    act(() => {
      jest.advanceTimersByTime(999);
    });
    expect(screen.getByRole('status')).toHaveTextContent(/back online!/i);

    // ...and gone once the second elapses.
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(container).toBeEmptyDOMElement();
  });

  it('ignores a stale verification result when the network flaps (generation counter)', async () => {
    let resolveFirstCheck: (_value: boolean) => void = () => {};
    const firstCheck = new Promise<boolean>((resolve) => {
      resolveFirstCheck = resolve;
    });
    (mockedNetworkService.checkConnectivity as jest.Mock).mockReturnValueOnce(
      firstCheck
    );

    render(<OfflineBanner />);

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      /currently offline/i
    );

    // Network flaps online -> offline before the first verification resolves.
    act(() => {
      window.dispatchEvent(new Event('online'));
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      /currently offline/i
    );

    // The stale "online" check finally resolves true — the generation
    // counter must have superseded it, so no success state may appear.
    await act(async () => {
      resolveFirstCheck(true);
      await flushMicrotasks();
    });

    expect(screen.queryByText(/back online!/i)).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /currently offline/i
    );
  });

  it('cancels the "Back Online!" state immediately if the connection drops again', async () => {
    render(<OfflineBanner />);

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await flushMicrotasks();
    });
    expect(screen.getByRole('status')).toHaveTextContent(/back online!/i);

    // A new offline event bumps the generation counter and must remove the
    // success state at once — the banner goes back to the offline message.
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      /currently offline/i
    );

    // The cancelled success timer must not hide the offline banner later.
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      /currently offline/i
    );
  });

  it('does not flash the "Back Online!" banner for an online event while already online', async () => {
    const { container } = render(<OfflineBanner />);

    expect(container).toBeEmptyDOMElement();

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await flushMicrotasks();
    });

    expect(container).toBeEmptyDOMElement();
  });

  it('shows the success state on reconnect after mounting while offline', async () => {
    (mockedNetworkService.getIsOnline as jest.Mock).mockReturnValue(false);

    render(<OfflineBanner />);

    expect(screen.getByRole('status')).toHaveTextContent(
      /currently offline/i
    );

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await flushMicrotasks();
    });

    expect(screen.getByRole('status')).toHaveTextContent(/back online!/i);
  });
});
