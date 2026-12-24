import { useState } from "react";
import { checkSlotOverlap } from "../utils/timeUtils";
import "./styles/BookingForm.css";
function BookingForm({
  venue,
  existingBookings,
  onSubmitBooking,
  onCancel
}) {
  const [error, setError] = useState("");

  function handleForm(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    data.venueId = venue.id;


    if (data.endTime <= data.startTime) {
      setError("End time must be after starting time ");
      return;
    }
    const status = checkSlotOverlap(data, existingBookings);
    if (status.hasApprovedConflict) {
      setError("This Time Slot is Approved to Another one");
      return;
    }
    onSubmitBooking(data);
    setError("");

  }
  return (
    <div className="booking-form">
      <div className="venue-info">
        <h2>{venue.name}</h2>
        <p>Capacity:{venue.capacity}</p>
        <p>Block:{venue.block}</p>
      </div>
      <form onSubmit={(e) => handleForm(e)}>
        <input type="date" name="date" id="date" required />

        <div className="form-time">
          <p>Starting Time</p>
          <input type="time" name="startTime" id="startTime" required />
          <p>Ending Time</p>
          <input type="time" name="endTime" id="endTime" required />
        </div>

        <p>Purpose</p>
        <input type="text" name="purpose" id="purpose" required />

        <button type="submit">Request Slot</button>
        <button onClick={onCancel} type="button">
          Cancel
        </button>
      </form>
      {error ? (
        <div className="show-error">
          <p className="error">{error}</p>
        </div>
      ) : null}
    </div>
  );
}

export default BookingForm;
