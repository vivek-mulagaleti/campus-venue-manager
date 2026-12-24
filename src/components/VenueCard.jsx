import "./styles/VenueCard.css";
function VenueCard({ venue, onRequest }) {
  return (
    <div className="venue-card">
      <div className="venue-top-row">
        <span className="venue-status-badge">Available</span>
      </div>

      <div className="venue-body">
        <div className="venue-info">
          <h2 className="venue-name">{venue.name}</h2>
          <p className="venue-type">{venue.type}</p>
        </div>
      </div>

      <div className="venue-meta">
        <p className="venue-block">{venue.block}</p>
        <p className="venue-capacity">Capacity: {venue.capacity}</p>
      </div>

      <button
        className="venue-request-btn"
        onClick={() => {
          onRequest(venue);
        }}
      >
        Request Slot
      </button>
    </div>
  );
}

export default VenueCard;
