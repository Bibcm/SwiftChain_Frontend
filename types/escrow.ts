import { z } from 'zod';

/**
 * Zod schema for the escrow status wire value returned by the backend API.
 */
export const escrowStatusSchema = z.enum([
  'released',
  'locked',
  'pending',
  'Unknown',
]);

/**
 * Escrow status union derived from the wire schema.
 */
export type EscrowStatus = z.infer<typeof escrowStatusSchema>;

/**
 * Zod schema for the escrow details wire shape fetched from the backend API.
 */
export const escrowDetailsSchema = z.object({
  requiredSignatures: z.number(),
  currentSignatures: z.number(),
  isReleased: z.boolean(),
  signers: z.array(z.string()),
  status: escrowStatusSchema,
});

/**
 * Represents the details of an escrow contract fetched from the blockchain.
 */
export type EscrowDetails = z.infer<typeof escrowDetailsSchema>;

/**
 * Parameters for locking escrow funds.
 */
export interface LockEscrowParams {
  deliveryId: string;
  amount: number;
  currency: string;
  walletAddress: string;
}

/**
 * Response structure after a successful lock transaction.
 */
export interface LockEscrowResponse {
  success: boolean;
  message: string;
  escrowId: string;
  transactionHash: string;
  lockedAmount: string;
}

/**
 * Parameters for releasing escrow funds.
 */
export interface ReleaseEscrowParams {
  escrowId: string;
  deliveryId: string;
  walletAddress: string;
}

/**
 * Response structure after a successful release transaction.
 */
export interface ReleaseEscrowResponse {
  success: boolean;
  message?: string;
  transactionHash?: string;
}

/**
 * The response structure after a successful fund release transaction.
 */
export interface ReleaseFundsResponse {
  success: boolean;
  transactionHash: string;
}
/**
 * Fee inputs for an escrow payout, returned by the backend payout quote API.
 * All amounts are denominated in `currency`.
 */
export interface PayoutFeeQuote {
  /** Gross amount currently held in escrow. */
  escrowAmount: number;
  /** Asset code of the escrow, e.g. `XLM` or `USDC`. */
  currency: string;
  /** Platform commission as a percentage of the escrow amount, e.g. `2.5`. */
  platformFeePercent: number;
  /** Estimated network (gas) cost of the release transaction, in `currency`. */
  estimatedGasFee: number;
}

/**
 * Derived payout breakdown shown in the release confirmation view.
 */
export interface PayoutFeeBreakdown {
  currency: string;
  grossAmount: number;
  platformFeePercent: number;
  platformFee: number;
  estimatedGasFee: number;
  /** Amount the driver receives after fees. Never negative. */
  netPayout: number;
}
