import { useState } from "react";
import { checkSlotOverlap } from "../utils/timeUtils";
import "./styles/BookingForm.css";
function BookingForm({ venue, existingBookings, onSubmitBooking, onCancel }) {
  const [error, setError] = useState("");

  //this function is to take the inputs from the form and
  //checking the conflict and adding the data.

  function handleForm(e) {
    e.preventDefault();
    setError("");
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    data.venueId = venue.id;

    const cleanPurpose = data.purpose.trim();

    if (!cleanPurpose) {
      setError("Purpose cannot be empty or spaces only.");
      return;
    }

    // Save the trimmed values back so extra spaces don't get stored
    data.purpose = cleanPurpose;
    data.targetClass = data.targetClass.trim();

    if (data.date < getTodayDate()) {
      setError("You cant book to past dates");
      return;
    }

    if (data.endTime <= data.startTime) {
      setError("End time must be after starting time ");
      return;
    }
    const status = checkSlotOverlap(data, existingBookings);
    if (status.hasApprovedConflict) {
      setError("This Time Slot is Approved to Another one");
      return;
    }
    data.status = "PENDING";
    data.bookingId = crypto.randomUUID();
    onSubmitBooking(data);
  }

  //this function to prevent selecting previous dates.

  function getTodayDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const date = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${date}`;
  }
  return (
    <div className="booking-form">
      <div className="venue-info">
        <h2>{venue.name}</h2>
        <p>Capacity:{venue.capacity}</p>
        <p>Block:{venue.block}</p>
      </div>
      <form onSubmit={handleForm}>
        <label htmlFor="date">Date</label>
        <input
          type="date"
          name="date"
          id="date"
          min={getTodayDate()}
          required
        />

        <div className="form-time">
          <label htmlFor="startTime">Start Time</label>
          <input type="time" name="startTime" id="startTime" required />

          <label htmlFor="endTime">End Time</label>
          <input type="time" name="endTime" id="endTime" required />
        </div>

        <label htmlFor="purpose">Purpose</label>
        <input type="text" name="purpose" id="purpose" required />

        <label htmlFor="targetClass">Target Class</label>
        <input type="text" name="targetClass" id="targetClass" />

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
