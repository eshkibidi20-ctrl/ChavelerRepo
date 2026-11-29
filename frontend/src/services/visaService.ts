import { apiRequest } from '@/services/apiClient';
import type { VisaCountryDto, VisaInquiryDto } from '@/types/travel';

export async function getVisaCountries(): Promise<VisaCountryDto[]> {
  return apiRequest<VisaCountryDto[]>('/visa-countries');
}

export async function submitVisaInquiry(inquiry: VisaInquiryDto): Promise<void> {
  const travelDate = /^\d{4}-\d{2}$/.test(inquiry.travelDate)
    ? `${inquiry.travelDate}-01`
    : inquiry.travelDate;
  await apiRequest('/visa-inquiries', {
    method: 'POST',
    body: JSON.stringify({ ...inquiry, travelDate }),
  });
}
