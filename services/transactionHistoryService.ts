import { z } from 'zod';
import api from '@/lib/api';
import type { TransactionStatus } from '@/types/transaction';

const transactionStatusSchema = z.enum([
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
]) as unknown as z.ZodType<TransactionStatus>;

export const TransactionRecordSchema = z.object({
  id: z.string(),
  /** Stellar transaction hash. */
  hash: z.string(),
  /** ISO timestamp of when the transaction was submitted. */
  date: z.string(),
  type: z.enum(['ESCROW_LOCK', 'ESCROW_RELEASE', 'REFUND', 'PAYOUT']),
  amount: z.number(),
  currency: z.string(),
  status: transactionStatusSchema,
  counterparty: z.string().optional(),
  deliveryId: z.string().optional(),
});

export type TransactionRecord = z.infer<typeof TransactionRecordSchema>;

export const TransactionHistoryResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  data: z.array(TransactionRecordSchema).optional(),
});

export type TransactionHistoryResponse = z.infer<typeof TransactionHistoryResponseSchema>;

export const EscrowStatusWireSchema = z.object({
  escrowId: z.string(),
  status: z.enum([
    'CREATED',
    'FUNDED',
    'RELEASED',
    'REFUNDED',
    'DISPUTED',
    'CANCELLED',
  ]),
  amount: z.number().optional(),
  currency: z.string().optional(),
  updatedAt: z.string().optional(),
  deliveryId: z.string().optional(),
  transactionHash: z.string().optional(),
});

export type EscrowStatusWire = z.infer<typeof EscrowStatusWireSchema>;

/**
 * transactionHistoryService — reads the authenticated user's on-chain
 * transaction history for the settings and wallet history views.
 */
export const transactionHistoryService = {
  async getTransactions(): Promise<TransactionHistoryResponse> {
    try {
      const { data } = await api.get<unknown>('/transactions');
      const parsed = TransactionHistoryResponseSchema.safeParse(data);

      if (!parsed.success) {
        return {
          success: false,
          message: 'Invalid transaction history response from server',
        };
      }

      return parsed.data;
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to load transaction history',
      };
    }
  },
};