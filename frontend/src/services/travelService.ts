import { apiRequest, ApiRequestError } from '@/services/apiClient';
import type { TourPackageDto } from '@/types/travel';

export interface PackageAvailabilityDto {
  travelDate: string;
  maxSlots: number;
  bookedSlots: number;
  remainingSlots: number;
}

export function getPackageAvailability(slug: string, date: string): Promise<PackageAvailabilityDto> {
  return apiRequest<PackageAvailabilityDto>(
    `/packages/${encodeURIComponent(slug)}/availability?date=${encodeURIComponent(date)}`,
  );
}

export async function getTourPackages(): Promise<TourPackageDto[]> {
  return apiRequest<TourPackageDto[]>('/packages');
}

export async function getTourPackageBySlug(slug: string): Promise<TourPackageDto | null> {
  try {
    return await apiRequest<TourPackageDto>(`/packages/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}
