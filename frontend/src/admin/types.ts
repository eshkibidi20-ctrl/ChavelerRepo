export type AdminBookingStatus = 'Confirmed' | 'Pending Payment' | 'Payment Submitted' | 'Needs Review'
  | 'Cancellation Requested' | 'Date Change Requested' | 'Cancelled' | 'Completed';
export type AdminPackageStatus = 'Published' | 'Draft';

export interface AdminBooking {
  id: string;
  referenceCode: string;
  traveler: string;
  email: string;
  packageTitle: string;
  destination: string;
  travelDate: string;
  guests: number;
  amount: number;
  status: AdminBookingStatus;
  createdAt: string;
  paidAmount: number;
  amountDueNow: number;
  remainingBalance: number;
  voucherCode?: string | null;
  paymentProofUrl?: string | null;
  transactionReference?: string | null;
  coordinatorNotes?: string | null;
  travelerManifest?: Array<{ name: string; age?: number | null }>;
  paymentMethod?: string | null;
  cancellationReason?: string | null;
  changeRequestType?: string | null;
  leadTravelerPhone?: string | null;
  refundableAmount: number;
}

export interface AdminBookingDetails {
  booking: AdminBooking;
  items: Array<{
    packageTitle: string;
    destination: string;
    travelDate: string;
    adults: number;
    children: number;
    adultUnitPrice: number;
    childUnitPrice: number;
  }>;
}

export interface AdminPackage {
  id: string;
  title: string;
  destination: string;
  category: 'Domestic' | 'International' | 'Activities';
  duration: string;
  price: number;
  bookings: number;
  status: AdminPackageStatus;
  updatedAt: string;
  imageUrl?: string;
  shortDescription?: string;
  originalPrice?: number;
  days?: number;
  nights?: number;
  discountPercent?: number;
  tag?: string;
  highlights?: string[];
  inclusions?: string[];
  exclusions?: string[];
  itinerary?: Array<{ day: number; title: string; activities: string[] }>;
  departureCity?: string;
  minPax?: number;
  maxSlotsPerDate?: number;
  cutoffDaysBeforeTravel?: number;
  dayByDayItinerary?: Array<{ dayNumber: number; title: string; description: string }>;
  cancellationPolicy?: string;
  allowDepositOption?: boolean;
  depositPercent?: number;
}

export interface AdminPackageWrite {
  title: string;
  destination: string;
  category: AdminPackage['category'];
  duration: string;
  price: number;
  status: AdminPackageStatus;
  imageUrl?: string;
  shortDescription?: string;
  originalPrice?: number;
  days?: number;
  nights?: number;
  discountPercent?: number;
  tag?: string;
  highlights?: string[];
  inclusions?: string[];
  exclusions?: string[];
  itinerary?: Array<{ day: number; title: string; activities: string[] }>;
  departureCity?: string;
  minPax?: number;
  maxSlotsPerDate?: number;
  cutoffDaysBeforeTravel?: number;
  dayByDayItinerary?: Array<{ dayNumber: number; title: string; description: string }>;
  cancellationPolicy?: string;
  allowDepositOption?: boolean;
  depositPercent?: number;
}

export interface AdminVisaInquiry {
  id: string;
  traveler: string;
  country: string;
  purpose: 'Tourism' | 'Business' | 'Visiting relatives' | 'Other';
  email: string;
  submittedAt: string;
  status: 'New' | 'In Progress' | 'Documents Reviewing' | 'Lodged at Embassy' | 'Approved' | 'Completed';
  priority: 'High' | 'Normal';
  assignedSpecialist?: string | null;
  internalNotes?: string | null;
  passportReceived?: boolean;
  bankCertificateReceived?: boolean;
  itrReceived?: boolean;
  photoReceived?: boolean;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'Administrator' | 'Staff' | 'Viewer';
  status: 'Active' | 'Invited';
  lastActive: string | null;
}

export interface AdminDashboardData {
  totalRevenue: number;
  revenueChange: number;
  bookings: number;
  bookingsChange: number;
  pendingInquiries: number;
  activePackages: number;
  draftPackages: number;
  recentBookings: AdminBooking[];
  popularPackages: AdminPackage[];
  upcomingDepartures: AdminBooking[];
  paymentsAwaitingVerification: number;
  pendingVisaCases: number;
  monthlyRevenue: number;
  monthlyBookings: number;
}

export interface AdminWorkspaceSettings {
  businessName: string;
  supportEmail: string;
  timeZone: string;
  requirePaymentReview: boolean;
  autoSendVouchers: boolean;
  inquiryAlerts: boolean;
  dailyDigest: boolean;
}
