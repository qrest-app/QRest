import type { RequestStatus } from '@qrest/shared';

export type GuestLanguage = 'tr' | 'en';
/**
 * `closed`: the stream answered an HTTP error (for example 401 for an invalid or
 * deactivated room, US-RT-05 5.2) and EventSource will not retry it.
 */
export type GuestStreamConnection = 'connecting' | 'live' | 'reconnecting' | 'closed';

export type GuestRoute =
  | { screen: 'home' }
  | { screen: 'new-request' }
  | { screen: 'status'; requestId: string }
  | { screen: 'rate'; requestId: string };

export type GuestCategory = {
  id: string;
  name?: string;
  nameTR?: string;
  nameEN?: string;
  active?: boolean;
};

export type GuestRequest = {
  id: string;
  categoryId: string;
  category?: string;
  description: string;
  status: RequestStatus;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  photoUrl?: string | null;
  rating?: number | null;
  comment?: string | null;
};

export type GuestRequestInput = {
  categoryId: string;
  description: string;
  clientRequestId: string;
};

export type GuestFieldErrors = Partial<Record<'categoryId' | 'description' | 'photo' | 'rating', string>>;

export class GuestApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly fieldErrors: GuestFieldErrors = {},
  ) {
    super(message);
    this.name = 'GuestApiError';
  }
}
