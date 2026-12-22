export function checkSlotOverlap(newBooking, existingBooking) {
//   const hasApprovedConflict = existingBooking.some((booking) => {
//     return (
//       booking.venueId === newBooking.venueId &&
//       booking.startTime === newBooking.startTime &&
//       booking.endTime === newBooking.endTime &&
//       booking.date === newBooking.date &&
//       booking.status === "APPROVED"
//     );
//   });

//   const hasPandingConflict = existingBooking.some((booking) => {
//     return (
//       booking.venueId === newBooking.venueId &&
//       booking.startTime === newBooking.startTime &&
//       booking.endTime === newBooking.endTime &&
//       booking.date === newBooking.date &&
//       booking.status === "PENDING"
//     );
//   });

  const overlappingBookings = existingBooking.filter((booking) => {
    return (
      booking.venueId === newBooking.venueId &&
      booking.date === newBooking.date &&
      newBooking.endTime > booking.startTime &&
      newBooking.startTime < booking.endTime &&
      booking.status!="REJECTED"
    );
  });

  const hasPendingConflict = overlappingBookings.some((booking)=>booking.status === "PENDING");

  const hasApprovedConflict = overlappingBookings.some((booking)=>booking.status === "APPROVED");

  return { hasApprovedConflict, hasPendingConflict, overlappingBookings };
}
