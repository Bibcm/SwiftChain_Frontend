import React from 'react';
import { render, act, waitFor } from '@testing-library/react';
import { useInView } from '@/hooks/useInView';

/**
 * useInView Hook Tests
 *
 * Exercises the hook through a real element because IntersectionObserver is
 * only created once a ref is attached to a node.
 */

const mockIntersectionObserver = jest.fn();
const mockObserve = jest.fn();
const mockDisconnect = jest.fn();
const mockUnobserve = jest.fn();

let observerCallback: IntersectionObserverCallback = () => {};

beforeEach(() => {
  mockIntersectionObserver.mockClear();
  mockObserve.mockClear();
  mockDisconnect.mockClear();
  mockUnobserve.mockClear();

  mockIntersectionObserver.mockImplementation((callback: IntersectionObserverCallback) => {
    observerCallback = callback;
    return {
      observe: mockObserve,
      unobserve: mockUnobserve,
      disconnect: mockDisconnect,
      root: null,
      rootMargin: '0px',
      thresholds: [0],
    };
  });

  global.IntersectionObserver = mockIntersectionObserver as unknown as typeof IntersectionObserver;
});

type Options = Parameters<typeof useInView>[1];

function Probe({
  externalRef,
  options,
}: {
  externalRef?: React.RefObject<HTMLElement | null>;
  options?: Options;
}) {
  const { isInView, ref } = useInView(externalRef, options);
  return (
    <div ref={ref as React.RefObject<HTMLDivElement>} data-testid="probe">
      {isInView ? 'in-view' : 'out-of-view'}
    </div>
  );
}

describe('useInView', () => {
  it('initializes with isInView as false', () => {
    const { getByTestId } = render(<Probe />);
    expect(getByTestId('probe')).toHaveTextContent('out-of-view');
  });

  it('creates and attaches its own ref', () => {
    render(<Probe />);
    expect(mockObserve).toHaveBeenCalledTimes(1);
    expect(mockObserve.mock.calls[0][0]).toBeInstanceOf(HTMLDivElement);
  });

  it('observes the element referenced by an external ref', () => {
    function ExternalRefProbe() {
      const ref = React.useRef<HTMLDivElement>(null);
      const { isInView } = useInView(ref);
      return (
        <div ref={ref} data-testid="probe">
          {isInView ? 'in-view' : 'out-of-view'}
        </div>
      );
    }

    const { getByTestId } = render(<ExternalRefProbe />);
    expect(mockObserve.mock.calls[0][0]).toBe(getByTestId('probe'));
  });

  it('disconnects the observer on unmount', () => {
    const { unmount } = render(<Probe />);
    unmount();
    expect(mockDisconnect).toHaveBeenCalled();
  });

  it('sets isInView to true when the element enters the viewport', async () => {
    const { getByTestId } = render(<Probe />);

    act(() => {
      observerCallback([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver);
    });

    await waitFor(() => expect(getByTestId('probe')).toHaveTextContent('in-view'));
  });

  it('sets isInView back to false when the element leaves the viewport', async () => {
    const { getByTestId } = render(<Probe />);

    act(() => {
      observerCallback([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver);
    });
    await waitFor(() => expect(getByTestId('probe')).toHaveTextContent('in-view'));

    act(() => {
      observerCallback([{ isIntersecting: false }] as IntersectionObserverEntry[], {} as IntersectionObserver);
    });
    await waitFor(() => expect(getByTestId('probe')).toHaveTextContent('out-of-view'));
  });

  it('calls onChange when visibility changes', () => {
    const onChange = jest.fn();
    render(<Probe options={{ onChange }} />);

    act(() => {
      observerCallback([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver);
    });

    expect(onChange).toHaveBeenCalledWith(true);

    act(() => {
      observerCallback([{ isIntersecting: false }] as IntersectionObserverEntry[], {} as IntersectionObserver);
    });

    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('passes the threshold option to the observer', () => {
    render(<Probe options={{ threshold: 0.5 }} />);
    expect(mockIntersectionObserver.mock.calls[0][1].threshold).toBe(0.5);
  });

  it('passes the margin option to the observer', () => {
    render(<Probe options={{ margin: '10px' }} />);
    expect(mockIntersectionObserver.mock.calls[0][1].rootMargin).toBe('10px');
  });

  it('assumes the element is in view when IntersectionObserver is unavailable', () => {
    const originalIO = global.IntersectionObserver;
    delete (global as { IntersectionObserver?: unknown }).IntersectionObserver;

    const { getByTestId } = render(<Probe />);
    expect(getByTestId('probe')).toHaveTextContent('in-view');

    global.IntersectionObserver = originalIO;
  });
});
