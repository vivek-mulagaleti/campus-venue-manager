import "./styles/RequestCard.css";
function RequestCard({ booking, totalVenues }) {
    const matchedVenue = totalVenues.find((v) => v.id === booking.venueId);
  return (
    <div className="my-submitted-bookings-card">
      <h2>
        {matchedVenue?.name || '-'}
      </h2>
      <p>{matchedVenue?.block || '-'}</p>
      <p>{booking.startTime}</p>
      <p>{booking.endTime}</p>
      <p>{booking.status}</p>
      {booking.targetClass.length>1 ? <p>Target Class:{booking.targetClass}</p> : null}
      
    </div>
  );
}

export default RequestCard;
