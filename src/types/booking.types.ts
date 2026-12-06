export interface BookingDates {
  checkin: string;
  checkout: string;
}

export interface Booking {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: BookingDates;
  additionalneeds?: string;
}

export interface BookingOverrides extends Partial<Omit<Booking, 'bookingdates'>> {
  bookingdates?: Partial<BookingDates>;
}

export interface CreateBookingResponse {
  bookingid: number;
  booking: Booking;
}

export interface AuthResponse {
  token: string;
}

export interface BookingFilters {
  firstname?: string;
  lastname?: string;
  checkin?: string;
  checkout?: string;
}

export interface BookingIdEntry {
  bookingid: number;
}

export interface Credentials {
  username: string;
  password: string;
}
