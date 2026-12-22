import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import AddressAutocomplete from '@/components/logistics/AddressAutocomplete';
import { ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS } from '@/hooks/useAddressAutocomplete';
import { fetchPlaceSuggestions } from '@/services/places';
import { mockAbujaSuggestions, mockLagosSuggestions } from '../../__mocks__/placesMockData';

jest.mock('@/services/places', () => ({
  fetchPlaceSuggestions: jest.fn(),
}));

const fetchMock = fetchPlaceSuggestions as jest.MockedFunction<typeof fetchPlaceSuggestions>;

function typeInto(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('AddressAutocomplete - debounced Places API calls', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(mockLagosSuggestions);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('makes a single API call with the final value after rapid typing', async () => {
    render(<AddressAutocomplete />);
    const input = screen.getByPlaceholderText(/start typing an address/i);

    for (const value of ['L', 'La', 'Lag', 'Lago', 'Lagos']) {
      typeInto(input, value);
      await advance(50);
    }
    expect(fetchMock).not.toHaveBeenCalled();

    await advance(ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('Lagos');
    expect(await screen.findByText(mockLagosSuggestions[0].place_name)).toBeInTheDocument();
  });

  it('waits the full 300ms after the last keystroke before calling the API', async () => {
    render(<AddressAutocomplete />);
    const input = screen.getByPlaceholderText(/start typing an address/i);

    typeInto(input, 'Lagos');
    await advance(ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS - 1);
    expect(fetchMock).not.toHaveBeenCalled();

    await advance(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cancels the pending call when the component unmounts', async () => {
    const { unmount } = render(<AddressAutocomplete />);
    typeInto(screen.getByPlaceholderText(/start typing an address/i), 'Lagos');

    unmount();
    await advance(ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS * 2);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not search again or clear the choice after a suggestion is selected', async () => {
    const onSelect = jest.fn();
    render(<AddressAutocomplete onSelect={onSelect} />);
    const input = screen.getByPlaceholderText(/start typing an address/i);

    typeInto(input, 'Lagos');
    await advance(ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS);
    fireEvent.click(await screen.findByText(mockLagosSuggestions[0].place_name));
    await advance(ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS * 2);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue(mockLagosSuggestions[0].place_name);
    expect(screen.getByText(`Selected: ${mockLagosSuggestions[0].place_name}`)).toBeInTheDocument();
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ place_name: mockLagosSuggestions[0].place_name }),
    );
  });

  it('ignores a slower response for an older query', async () => {
    let resolveFirst: (value: typeof mockLagosSuggestions) => void = () => {};
    fetchMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(mockAbujaSuggestions);

    render(<AddressAutocomplete />);
    const input = screen.getByPlaceholderText(/start typing an address/i);

    typeInto(input, 'Lagos');
    await advance(ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS);
    typeInto(input, 'Abuja');
    await advance(ADDRESS_AUTOCOMPLETE_DEBOUNCE_MS);
    expect(await screen.findByText(mockAbujaSuggestions[0].place_name)).toBeInTheDocument();

    await act(async () => {
      resolveFirst(mockLagosSuggestions);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(mockLagosSuggestions[0].place_name)).not.toBeInTheDocument();
    expect(screen.getByText(mockAbujaSuggestions[0].place_name)).toBeInTheDocument();
  });
});
