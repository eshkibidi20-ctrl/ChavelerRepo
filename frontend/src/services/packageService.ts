import { apiRequest, ApiRequestError } from '@/services/apiClient';
import type { PagedResultDto, TourPackageDto } from '@/types/travel';

export async function getPackages(): Promise<PagedResultDto<TourPackageDto>> {
  const items = await apiRequest<TourPackageDto[]>('/packages');
  return { items, totalCount: items.length, page: 1, pageSize: items.length };
}

export async function getPackageBySlug(slug: string): Promise<TourPackageDto | undefined> {
  try {
    return await apiRequest<TourPackageDto>(`/packages/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return undefined;
    throw error;
  }
}
