/**
 * DriverAssignmentPanel Component Tests
 *
 * The panel uses dnd-kit: dragging a pending shipment card onto a driver
 * drop-zone requests an assignment. dnd-kit is mocked so the drag-end handler
 * can be invoked directly, which keeps these tests deterministic in jsdom.
 */

import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { DriverAssignmentPanel } from '@/components/fleet/DriverAssignmentPanel';
import { useDriverAssignment } from '@/hooks/useDriverAssignment';
import type { PendingShipment } from '@/types/driverAssignment';
import type { Driver } from '@/types/fleet';

jest.mock('@/hooks/useDriverAssignment');
const mockUseDriverAssignment = useDriverAssignment as jest.MockedFunction<
  typeof useDriverAssignment
>;

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('@dnd-kit/core', () => {
  const React = require('react');
  return {
    DndContext: ({ children, onDragEnd }: { children: React.ReactNode; onDragEnd: unknown }) => {
      (globalThis as { __onDragEnd?: unknown }).__onDragEnd = onDragEnd;
      return React.createElement('div', null, children);
    },
    useDraggable: () => ({
      attributes: {},
      listeners: {},
      setNodeRef: jest.fn(),
      transform: null,
      isDragging: false,
    }),
    useDroppable: () => ({ setNodeRef: jest.fn(), isOver: false }),
  };
});

const shipments: PendingShipment[] = [
  {
    id: 'ship-1',
    pickupAddress: 'Lagos',
    dropoffAddress: 'Ibadan',
    packageDescription: 'Fragile electronics',
    priority: 'urgent',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'ship-2',
    pickupAddress: 'Abuja',
    dropoffAddress: 'Kano',
    packageDescription: 'Office supplies',
    priority: 'standard',
    createdAt: '2026-01-02T00:00:00Z',
  },
];

const drivers: Driver[] = [
  {
    id: 'driver-1',
    name: 'Alice',
    vehicleType: 'van',
    activeDeliveries: 1,
  } as Driver,
  {
    id: 'driver-2',
    name: 'Bola',
    vehicleType: 'truck',
    activeDeliveries: 4,
  } as Driver,
];

const baseHookReturn = (
  overrides: Partial<ReturnType<typeof useDriverAssignment>> = {},
): ReturnType<typeof useDriverAssignment> => ({
  shipments,
  drivers,
  isLoading: false,
  error: null,
  pendingAssignment: null,
  requestAssignment: jest.fn(),
  cancelAssignment: jest.fn(),
  confirmAssignment: jest.fn().mockResolvedValue(undefined),
  isAssigning: false,
  ...overrides,
});

function triggerDragEnd(activeId: string, overId: string | null) {
  const handler = (globalThis as { __onDragEnd?: (event: unknown) => void }).__onDragEnd;
  act(() => {
    handler?.({ active: { id: activeId }, over: overId ? { id: overId } : null });
  });
}

describe('DriverAssignmentPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseDriverAssignment.mockReturnValue(baseHookReturn());
  });

  it('shows a loading state while shipments and drivers load', () => {
    mockUseDriverAssignment.mockReturnValue(baseHookReturn({ isLoading: true }));
    render(<DriverAssignmentPanel />);
    expect(screen.getByText('Loading shipments and drivers...')).toBeInTheDocument();
  });

  it('shows the error message when loading fails', () => {
    mockUseDriverAssignment.mockReturnValue(baseHookReturn({ error: 'Unable to load fleet data' }));
    render(<DriverAssignmentPanel />);
    expect(screen.getByText('Unable to load fleet data')).toBeInTheDocument();
  });

  it('renders pending shipments with their route and priority', () => {
    render(<DriverAssignmentPanel />);

    expect(screen.getAllByText('Fragile electronics').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Office supplies').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Lagos → Ibadan/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('urgent').length).toBeGreaterThan(0);
  });

  it('renders each driver as a drop zone', () => {
    render(<DriverAssignmentPanel />);

    expect(screen.getAllByText('Alice').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bola').length).toBeGreaterThan(0);
    expect(screen.getByTestId('driver-dropzone-driver-1')).toBeInTheDocument();
    expect(screen.getByTestId('driver-dropzone-driver-2')).toBeInTheDocument();
  });

  it('shows an empty state when there are no pending shipments', () => {
    mockUseDriverAssignment.mockReturnValue(baseHookReturn({ shipments: [] }));
    render(<DriverAssignmentPanel />);
    expect(screen.getByText('No pending shipments.')).toBeInTheDocument();
  });

  it('requests an assignment when a shipment is dropped on a driver', () => {
    const requestAssignment = jest.fn();
    mockUseDriverAssignment.mockReturnValue(baseHookReturn({ requestAssignment }));

    render(<DriverAssignmentPanel />);
    triggerDragEnd('ship-1', 'driver-1');

    expect(requestAssignment).toHaveBeenCalledWith({
      shipmentId: 'ship-1',
      driverId: 'driver-1',
    });
  });

  it('ignores a drop outside any driver', () => {
    const requestAssignment = jest.fn();
    mockUseDriverAssignment.mockReturnValue(baseHookReturn({ requestAssignment }));

    render(<DriverAssignmentPanel />);
    triggerDragEnd('ship-1', null);

    expect(requestAssignment).not.toHaveBeenCalled();
  });

  it('renders the confirmation dialog for a pending assignment', () => {
    mockUseDriverAssignment.mockReturnValue(
      baseHookReturn({ pendingAssignment: { shipmentId: 'ship-1', driverId: 'driver-1' } }),
    );

    render(<DriverAssignmentPanel />);

    const dialog = screen.getByRole('dialog', { name: 'Confirm assignment' });
    expect(dialog).toHaveTextContent('Fragile electronics');
    expect(dialog).toHaveTextContent('Alice');
  });

  it('does not render a confirmation dialog without a pending assignment', () => {
    render(<DriverAssignmentPanel />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirms the assignment and shows a success status', async () => {
    const confirmAssignment = jest.fn().mockResolvedValue(undefined);
    mockUseDriverAssignment.mockReturnValue(
      baseHookReturn({
        pendingAssignment: { shipmentId: 'ship-1', driverId: 'driver-1' },
        confirmAssignment,
      }),
    );

    render(<DriverAssignmentPanel />);
    screen.getByRole('button', { name: 'Confirm' }).click();

    await waitFor(() => expect(confirmAssignment).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Shipment assigned successfully',
    );
  });

  it('cancels the pending assignment', () => {
    const cancelAssignment = jest.fn();
    mockUseDriverAssignment.mockReturnValue(
      baseHookReturn({
        pendingAssignment: { shipmentId: 'ship-1', driverId: 'driver-1' },
        cancelAssignment,
      }),
    );

    render(<DriverAssignmentPanel />);
    screen.getByRole('button', { name: 'Cancel' }).click();

    expect(cancelAssignment).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('disables the confirm button while an assignment is in flight', () => {
    mockUseDriverAssignment.mockReturnValue(
      baseHookReturn({
        pendingAssignment: { shipmentId: 'ship-1', driverId: 'driver-1' },
        isAssigning: true,
      }),
    );

    render(<DriverAssignmentPanel />);
    expect(screen.getByRole('button', { name: 'Assigning...' })).toBeDisabled();
  });
});
