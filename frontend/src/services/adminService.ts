import type {
  AdminBooking,
  AdminBookingDetails,
  AdminBookingStatus,
  AdminDashboardData,
  AdminPackage,
  AdminPackageStatus,
  AdminPackageWrite,
  AdminUser,
  AdminVisaInquiry,
  AdminWorkspaceSettings,
} from '@/admin/types';
import { apiRequest } from '@/services/apiClient';
import { getAccessToken } from '@/services/authService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5050/api';

export async function getAdminPaymentProof(id: string): Promise<Blob> {
  const token = getAccessToken();
  const response = await fetch(`${API_BASE_URL}/admin/bookings/${encodeURIComponent(id)}/payment-proof`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(`Could not load payment proof (${response.status}).`);
  return response.blob();
}

function toPackageWriteModel(input: AdminPackageWrite) {
  const days = input.days ?? Number(input.duration.match(/(\d+)\s*d/i)?.[1] ?? 3);
  const nights = input.nights ?? Number(input.duration.match(/(\d+)\s*n/i)?.[1] ?? Math.max(days - 1, 0));
  const originalPrice = Math.max(input.originalPrice ?? input.price, input.price);

  return {
    title: input.title,
    destination: input.destination,
    category: input.category,
    duration: input.duration,
    days,
    nights,
    originalPrice,
    promoPrice: input.price,
    discountPercent: originalPrice > 0
      ? Math.round(((originalPrice - input.price) / originalPrice) * 100)
      : 0,
    imageUrl: input.imageUrl ?? '',
    tag: input.tag ?? 'Featured',
    shortDescription: input.shortDescription ?? '',
    highlights: input.highlights ?? [],
    inclusions: input.inclusions ?? [],
    exclusions: input.exclusions ?? [],
    itinerary: input.itinerary ?? [],
    departureCity: input.departureCity ?? 'Manila (MNL)',
    minPax: input.minPax ?? 1,
    maxSlotsPerDate: input.maxSlotsPerDate ?? 20,
    cutoffDaysBeforeTravel: input.cutoffDaysBeforeTravel ?? 3,
    dayByDayItinerary: input.dayByDayItinerary ?? [],
    cancellationPolicy: input.cancellationPolicy ?? '',
    allowDepositOption: input.allowDepositOption ?? true,
    depositPercent: input.depositPercent ?? 30,
    status: input.status,
  };
}

export function getAdminDashboard(period = '30d'): Promise<AdminDashboardData> {
  return apiRequest<AdminDashboardData>(`/admin/dashboard?period=${encodeURIComponent(period)}`);
}

export function getAdminBookings(): Promise<AdminBooking[]> {
  return apiRequest<AdminBooking[]>('/admin/bookings');
}

export function getAdminBookingDetails(id: string): Promise<AdminBookingDetails> {
  return apiRequest<AdminBookingDetails>(`/admin/bookings/${encodeURIComponent(id)}`);
}

export function verifyAdminBookingPayment(id: string): Promise<AdminBooking> {
  return apiRequest<AdminBooking>(`/admin/bookings/${encodeURIComponent(id)}/verify-payment`, { method: 'POST' });
}

export function rejectAdminBookingPayment(id: string, reason: string): Promise<AdminBooking> {
  return apiRequest<AdminBooking>(`/admin/bookings/${encodeURIComponent(id)}/reject-payment`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function updateAdminBookingNotes(id: string, notes: string): Promise<AdminBooking> {
  return apiRequest<AdminBooking>(`/admin/bookings/${encodeURIComponent(id)}/notes`, {
    method: 'PUT',
    body: JSON.stringify({ notes }),
  });
}

export function updateAdminBookingStatus(
  id: string,
  status: AdminBookingStatus,
): Promise<AdminBooking> {
  return apiRequest<AdminBooking>(`/admin/bookings/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function getAdminPackages(): Promise<AdminPackage[]> {
  return apiRequest<AdminPackage[]>('/admin/packages');
}

export function createAdminPackage(input: AdminPackageWrite): Promise<AdminPackage> {
  return apiRequest<AdminPackage>('/admin/packages', {
    method: 'POST',
    body: JSON.stringify(toPackageWriteModel(input)),
  });
}

export function updateAdminPackage(id: string, input: AdminPackageWrite): Promise<AdminPackage> {
  return apiRequest<AdminPackage>(`/admin/packages/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(toPackageWriteModel(input)),
  });
}

export function toggleAdminPackageStatus(
  id: string,
  status: AdminPackageStatus,
): Promise<AdminPackage> {
  return apiRequest<AdminPackage>(`/admin/packages/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function deleteAdminPackage(id: string): Promise<void> {
  return apiRequest<void>(`/admin/packages/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

interface ImageUploadResponse {
  url: string;
  fileName: string;
}

export async function uploadAdminImage(
  file: File,
  folder: 'packages' | 'destinations' = 'packages',
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  const result = await apiRequest<ImageUploadResponse>('/admin/uploads/images', {
    method: 'POST',
    body: formData,
  });
  return result.url;
}

export function getAdminVisaInquiries(): Promise<AdminVisaInquiry[]> {
  return apiRequest<AdminVisaInquiry[]>('/admin/visa-inquiries');
}

export function updateAdminVisaInquiry(
  id: string,
  update: Partial<Pick<AdminVisaInquiry, 'status' | 'priority' | 'assignedSpecialist' | 'internalNotes'
    | 'passportReceived' | 'bankCertificateReceived' | 'itrReceived' | 'photoReceived'>>,
): Promise<AdminVisaInquiry> {
  return apiRequest<AdminVisaInquiry>(`/admin/visa-inquiries/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(update),
  });
}

export function getAdminUsers(): Promise<AdminUser[]> {
  return apiRequest<AdminUser[]>('/admin/users');
}

export function inviteAdminUser(user: Pick<AdminUser, 'name' | 'email' | 'role'>): Promise<AdminUser> {
  return apiRequest<AdminUser>('/admin/users/invite', {
    method: 'POST',
    body: JSON.stringify(user),
  });
}

export function updateAdminUserRole(id: string, role: AdminUser['role']): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/admin/users/${encodeURIComponent(id)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export function removeAdminUser(id: string): Promise<void> {
  return apiRequest<void>(`/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getAdminWorkspaceSettings(): Promise<AdminWorkspaceSettings> {
  return apiRequest<AdminWorkspaceSettings>('/admin/settings');
}

export function updateAdminWorkspaceSettings(
  settings: AdminWorkspaceSettings,
): Promise<AdminWorkspaceSettings> {
  return apiRequest<AdminWorkspaceSettings>('/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}
