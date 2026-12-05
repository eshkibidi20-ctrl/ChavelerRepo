export type PackageCategory = 'Domestic' | 'International' | 'Activities';

export interface ItineraryDayDto {
  day: number;
  title: string;
  activities: string[];
}

export interface PackageItineraryDayDto {
  dayNumber: number;
  title: string;
  description: string;
}

export interface TourPackageDto {
  id: string;
  slug: string;
  title: string;
  destination: string;
  category: PackageCategory;
  duration: string;
  days: number;
  nights: number;
  regularPrice: number;
  promoPrice: number;
  discountPercent: number;
  imageUrl: string;
  tag: string;
  shortDescription: string;
  inclusions: string[];
  exclusions: string[];
  itinerary: ItineraryDayDto[];
  departureCity: string;
  minPax: number;
  maxSlotsPerDate: number;
  cutoffDaysBeforeTravel: number;
  dayByDayItinerary: PackageItineraryDayDto[];
  cancellationPolicy: string;
  allowDepositOption: boolean;
  depositPercent: number;
}

export interface VisaCountryDto {
  id: string;
  country: string;
  flag: string;
  processingDays: string;
  fee: number;
  documents: string[];
  tone: string;
}

export interface CartItemDto {
  id: string;
  package: TourPackageDto;
  travelDate: string;
  adults: number;
  children: number;
}

export interface CreateBookingRequestDto {
  leadTraveler: { name: string; email: string; phone: string };
  paymentMethod: string;
  promoCode?: string;
  specialRequests?: string;
  items: Array<{
    package: { id: string };
    travelDate: string;
    adults: number;
    children: number;
  }>;
  paymentPlan: 'Full Payment' | 'Reservation Deposit';
  travelerManifest: Array<{ name: string; age?: number }>;
}

export interface BookingConfirmationDto {
  referenceCode: string;
  createdAt: string;
  status: 'Confirmed' | 'Pending Payment' | 'Payment Submitted' | 'Needs Review'
    | 'Cancellation Requested' | 'Date Change Requested' | 'Cancelled' | 'Completed';
  total: number;
  amountDueNow: number;
  remainingBalance: number;
}

export interface BookingDto {
  id: string;
  referenceCode: string;
  title: string;
  destination: string;
  date: string;
  amount: number;
  status: 'Confirmed' | 'Pending Payment' | 'Payment Submitted' | 'Needs Review'
    | 'Cancellation Requested' | 'Date Change Requested' | 'Cancelled' | 'Completed';
  imageUrl: string;
  paidAmount: number;
  amountDueNow: number;
  remainingBalance: number;
  voucherCode?: string | null;
  paymentProofUrl?: string | null;
  transactionReference?: string | null;
  cancellationReason?: string | null;
  cancellationPolicy?: string | null;
  departureCity?: string | null;
  guestCount: number;
  leadTraveler: string;
  refundableAmount: number;
  inclusions?: string[] | null;
  itinerary?: PackageItineraryDayDto[] | null;
  changeRequestType?: string | null;
  paymentMethod?: string | null;
}

export interface VisaInquiryDto {
  country: string;
  purpose: 'Tourism' | 'Business' | 'Visiting relatives' | 'Other';
  name: string;
  email: string;
  travelDate: string;
  phone?: string;
  notes?: string;
}

export interface PagedResultDto<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}
