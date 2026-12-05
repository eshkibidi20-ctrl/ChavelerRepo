import { apiRequest } from '@/services/apiClient';
import type { BookingConfirmationDto, BookingDto, CreateBookingRequestDto } from '@/types/travel';

export interface HitPayCheckoutDto {
  paymentRequestId: string;
  checkoutUrl: string;
}

export async function createBooking(request: CreateBookingRequestDto): Promise<BookingConfirmationDto> {
  return apiRequest<BookingConfirmationDto>('/bookings', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function createHitPayCheckout(referenceCode: string): Promise<HitPayCheckoutDto> {
  return apiRequest<HitPayCheckoutDto>(
    `/bookings/${encodeURIComponent(referenceCode)}/hitpay-checkout`,
    { method: 'POST' },
  );
}

export async function getMyBookings(): Promise<BookingDto[]> {
  return apiRequest<BookingDto[]>('/bookings/me');
}

export async function uploadPaymentProof(
  referenceCode: string,
  file: File,
  transactionReference: string,
): Promise<BookingDto> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('transactionReference', transactionReference);
  return apiRequest<BookingDto>(`/bookings/${encodeURIComponent(referenceCode)}/payment-proof`, {
    method: 'POST',
    body: formData,
  });
}

export async function requestBookingCancellation(
  referenceCode: string,
  reason: string,
  requestType: 'Cancellation' | 'Date Change' = 'Cancellation',
): Promise<BookingDto> {
  return apiRequest<BookingDto>(`/bookings/${encodeURIComponent(referenceCode)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason, requestType }),
  });
}
