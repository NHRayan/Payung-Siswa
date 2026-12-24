// Author: Nahid Hasan Rayan (NHR)
// Feature switches. Change a value here, ship, and every screen, Ask NHR answer and API route
// that depends on it follows.

export const FEATURES = {
  /**
   * Booking visits to UTM International through Payung. Off until an office agrees to take
   * bookings here. While off: no "Visit UTM International" request, no Book buttons, Ask NHR
   * points to walk-in hours, and the API refuses new bookings for office (utm_staff) types.
   * Society (ISS) chats, questions, letters and concerns are unaffected, and visits already
   * requested stay visible to the student and to staff.
   */
  officeVisits: false,
} as const
