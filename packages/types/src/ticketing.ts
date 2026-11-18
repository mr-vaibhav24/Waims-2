import { z } from 'zod';
import { CurrencySchema, GstTaxBreakdownSchema } from './commerce';

export const TicketTierSchema = z.enum(['general', 'early_bird', 'vip', 'sponsor', 'student']);
export type TicketTier = z.infer<typeof TicketTierSchema>;

export const EventTicketStatusSchema = z.enum(['pending_payment', 'issued', 'checked_in', 'cancelled']);
export type EventTicketStatus = z.infer<typeof EventTicketStatusSchema>;

export interface EventTicketTypeRecord {
  id: string;
  eventId: string;
  name: string;
  tier: TicketTier;
  description?: string;
  priceInr: number;
  priceUsd: number;
  earlyBirdPriceInr?: number;
  earlyBirdPriceUsd?: number;
  earlyBirdUntil?: string;
  capacity: number;
  soldCount: number;
  remaining: number;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface IssuedEventTicket {
  id: string;
  ticketCode: string;
  eventId: string;
  ticketTypeId: string;
  ticketTypeName: string;
  buyerUserId: string | null;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone?: string;
  currency: z.infer<typeof CurrencySchema>;
  unitPrice: number;
  tax: z.infer<typeof GstTaxBreakdownSchema>;
  paymentOrderId: string;
  checkoutUrl: string;
  status: EventTicketStatus;
  qrToken: string | null;
  checkedInAt: string | null;
  checkedInBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export const CreateTicketTypeRequestSchema = z.object({
  eventId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  tier: TicketTierSchema.default('general'),
  description: z.string().trim().max(500).optional(),
  priceInr: z.number().nonnegative().max(1_000_000),
  priceUsd: z.number().nonnegative().max(50_000),
  earlyBirdPriceInr: z.number().nonnegative().max(1_000_000).optional(),
  earlyBirdPriceUsd: z.number().nonnegative().max(50_000).optional(),
  earlyBirdUntil: z.string().datetime().optional(),
  capacity: z.number().int().min(1).max(100_000)
});
export type CreateTicketTypeRequest = z.input<typeof CreateTicketTypeRequestSchema>;

export const CheckoutEventTicketRequestSchema = z.object({
  ticketTypeId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(10).default(1),
  currency: CurrencySchema.default('INR'),
  attendeeName: z.string().trim().min(2).max(120),
  attendeeEmail: z.string().trim().email(),
  attendeePhone: z.string().trim().max(30).optional(),
  buyerCountry: z.string().trim().length(2).toUpperCase().default('IN'),
  buyerStateCode: z.string().trim().regex(/^\d{2}$/).optional(),
  buyerGstin: z.string().trim().max(15).optional(),
  redirectUrl: z.string().url().optional()
});
export type CheckoutEventTicketRequest = z.input<typeof CheckoutEventTicketRequestSchema>;

export const CheckInTicketRequestSchema = z.object({
  qrToken: z.string().trim().min(10).max(500)
});
export type CheckInTicketRequest = z.input<typeof CheckInTicketRequestSchema>;
