/**
 * Cross-border transaction history types.
 *
 * Shared by the list and grid presentations of a user's settled and in-flight
 * cross-border transfers.
 */

import { z } from 'zod';
import type { EscrowStatus } from './status';

export type TransactionDirection = 'SENT' | 'RECEIVED';

/**
 * Zod schema for the wire-format transaction direction.
 */
export const transactionDirectionSchema = z.enum(['SENT', 'RECEIVED']);

/**
 * Zod schema for the wire-format escrow status.
 *
 * Kept in sync with the {@link EscrowStatus} union in `./status`.
 */
export const escrowStatusSchema = z.enum([
  'PENDING',
  'FUNDED',
  'RELEASED',
  'REFUNDED',
  'DISPUTED',
  'CANCELLED',
] as const) satisfies z.ZodType<EscrowStatus>;

/**
 * Zod schema for a single cross-border transaction as returned by the API.
 *
 * Validated at the service boundary before any formatter consumes the data.
 */
export const crossBorderTransactionSchema = z.object({
  id: z.string().min(1),
  /** Human-facing reference shown to the user, e.g. "SC-20260425-0001". */
  reference: z.string().min(1),
  direction: transactionDirectionSchema,
  /** Display name of the other party in the corridor. */
  counterparty: z.string(),
  /** Amount in the settlement asset. */
  amount: z.number(),
  /** Settlement asset code, e.g. "XLM" or "USDC". */
  assetCode: z.string().min(1),
  /** Quoted amount in the corridor's local fiat currency, when available. */
  fiatAmount: z.number().optional(),
  /** ISO 4217 code for {@link fiatAmount}. */
  fiatCurrency: z.string().optional(),
  /** ISO 3166-1 alpha-2 origin country. */
  originCountry: z.string().length(2),
  /** ISO 3166-1 alpha-2 destination country. */
  destinationCountry: z.string().length(2),
  escrowStatus: escrowStatusSchema,
  /** ISO 8601 creation timestamp. */
  createdAt: z.string().datetime(),
});

/**
 * Zod schema for the transaction history list response returned by the API.
 */
export const crossBorderTransactionHistorySchema = z.object({
  transactions: z.array(crossBorderTransactionSchema),
  total: z.number().int().nonnegative().optional(),
  nextCursor: z.string().nullable().optional(),
});

/**
 * Inferred wire-format type for a single cross-border transaction.
 */
export type CrossBorderTransaction = z.infer<typeof crossBorderTransactionSchema>;

/**
 * Inferred wire-format type for the transaction history response.
 */
export type CrossBorderTransactionHistory = z.infer<
  typeof crossBorderTransactionHistorySchema
>;