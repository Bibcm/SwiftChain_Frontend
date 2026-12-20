import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const WALLET_STORAGE_KEY = 'swiftchain_wallet';

interface WalletState {
  address: string | null;
  isConnected: boolean;
  chainId: number | null;
}

interface WalletActions {
  setWallet: (address: string, chainId: number) => void;
  clearWalletState: () => void;
}

type WalletStore = WalletState & WalletActions;

const initialState: WalletState = {
  address: null,
  isConnected: false,
  chainId: null,
};

export const useWalletStore = create<WalletStore>()(
  persist(
    (set) => ({
      ...initialState,

      setWallet: (address: string, chainId: number) =>
        set({ address, isConnected: true, chainId }),

      clearWalletState: () => set(initialState),
    }),
    {
      name: WALLET_STORAGE_KEY,
      // Only persist the connection state, not the actions
      partialize: (state) => ({
        address: state.address,
        isConnected: state.isConnected,
        chainId: state.chainId,
      }),
    }
  )
);

// Selectors: prefer atomic selectors so components only re-render when the
// selected slice changes (leveraging zustand v4's equality checks).
export const selectWalletAddress = (state: WalletStore) => state.address;
export const selectIsConnected = (state: WalletStore) => state.isConnected;
export const selectChainId = (state: WalletStore) => state.chainId;

// Stable action selectors (actions are referentially stable in zustand).
export const selectSetWallet = (state: WalletStore) => state.setWallet;
export const selectClearWalletState = (state: WalletStore) => state.clearWalletState;

// Derived selector for the full connection snapshot. Use with `useShallow`
// (from 'zustand/react/shallow') when subscribing to the whole object to
// avoid unnecessary re-renders from new object identities.
export const selectWalletConnection = (state: WalletStore) => ({
  address: state.address,
  isConnected: state.isConnected,
  chainId: state.chainId,
});