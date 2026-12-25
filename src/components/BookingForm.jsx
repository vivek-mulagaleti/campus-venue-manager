import { useState } from "react";
import { checkSlotOverlap } from "../utils/timeUtils";
import {
  formatDateLabel,
  formatLocalDate,
  formatTime12Hour,
  getCurrentLocalTime,
} from "../utils/slotUtils";
import "./styles/BookingForm.css";

function BookingForm({
  venue,
  selectedDate,
  selectedSlots = [],
  existingBookings = [],
  onSubmitBooking,
  onCancel,
}) {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!venue || selectedSlots.length === 0) {
    return (
      <aside
        className="booking-panel booking-panel--empty"
        aria-label="Request Booking"
      >
        <div className="booking-panel-header">
          <h2>Request Booking</h2>
        </div>

        <div className="booking-empty-state">
          <div className="booking-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
            </svg>
          </div>
          <p className="booking-empty-title">No time slots selected</p>
          <p className="booking-empty-text">
            Select one or more consecutive slots on an active venue to start a
            booking request.
          </p>
        </div>
      </aside>
    );
  }

  const sortedSlots = [...selectedSlots].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );
  const startTime = sortedSlots[0].startTime;
  const endTime = sortedSlots[sortedSlots.length - 1].endTime;
  const slotLabels = sortedSlots.map((s) => s.label).join(", ");
  const timeRangeLabel = `${formatTime12Hour(startTime)} - ${formatTime12Hour(endTime)}`;
  const dateLabel = formatDateLabel(selectedDate);

  const overlap = checkSlotOverlap(
    {
      venueId: venue.id,
      date: selectedDate,
      startTime,
      endTime,
    },
    existingBookings
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");

    const form = e.currentTarget;
    const formData = new FormData(form);
    const cleanPurpose = String(formData.get("purpose") ?? "").trim();
    const cleanTargetClass = String(formData.get("targetClass") ?? "").trim();

    if (!cleanPurpose) {
      setError("Purpose cannot be empty or spaces only.");
      return;
    }

    if (venue.isLocked) {
      setError("This venue is currently locked and cannot be booked.");
      return;
    }

    const today = formatLocalDate();
    if (
      selectedDate < today ||
      (selectedDate === today && startTime <= getCurrentLocalTime())
    ) {
      setError("This time slot has already passed. Pick an upcoming slot.");
      return;
    }

    if (endTime <= startTime) {
      setError("End time must be after starting time.");
      return;
    }

    const latestOverlap = checkSlotOverlap(
      {
        venueId: venue.id,
        date: selectedDate,
        startTime,
        endTime,
      },
      existingBookings
    );

    if (latestOverlap.hasApprovedConflict) {
      setError("This time slot is already approved for another request.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onSubmitBooking({
        venueId: venue.id,
        date: selectedDate,
        startTime,
        endTime,
        purpose: cleanPurpose,
        targetClass: cleanTargetClass,
      });

      if (!result?.ok) {
        setError(result?.error || "Could not submit booking request.");
        return;
      }

      form.reset();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <aside className="booking-panel" aria-label="Request Booking">
      <div className="booking-panel-header">
        <h2>Request Booking</h2>
      </div>

      <form className="booking-panel-form" onSubmit={handleSubmit}>
        <div className="booking-field">
          <label htmlFor="booking-venue-name">Class / Venue Name</label>
          <input
            id="booking-venue-name"
            type="text"
            className="booking-readonly-input"
            value={venue.name}
            readOnly
          />
        </div>

        <div className="booking-field">
          <label htmlFor="booking-capacity">Capacity</label>
          <input
            id="booking-capacity"
            type="text"
            className="booking-readonly-input"
            value={`${venue.capacity} Seats`}
            readOnly
          />
        </div>

        <div className="booking-field">
          <label htmlFor="booking-block">Block</label>
          <input
            id="booking-block"
            type="text"
            className="booking-readonly-input"
            value={venue.block}
            readOnly
          />
        </div>

        <div className="booking-field">
          <span className="booking-field-label">Selected Time Slots</span>
          <div className="booking-slot-summary">
            <p className="booking-slot-range">
              {timeRangeLabel}{" "}
              <span className="booking-slot-chips">({slotLabels})</span>
            </p>
            <p className="booking-slot-date">{dateLabel}</p>
          </div>
        </div>

        {overlap.hasPendingConflict ? (
          <div className="booking-notice booking-notice--pending" role="status">
            Another pending request overlaps this time slot. You can still
            submit; the Admin will decide priority.
          </div>
        ) : null}

        <div className="booking-field">
          <label htmlFor="booking-purpose">Purpose</label>
          <textarea
            id="booking-purpose"
            name="purpose"
            className="booking-textarea"
            rows={3}
            placeholder="e.g., Guest Lecture on AI, Extra Class / Workshop"
            disabled={isSubmitting}
            required
          />
        </div>

        <div className="booking-field">
          <label htmlFor="booking-target-class">Targeted Group</label>
          <textarea
            id="booking-target-class"
            name="targetClass"
            className="booking-textarea"
            rows={2}
            placeholder="e.g., 3rd Year CSE - Section B, Engineering Students"
            disabled={isSubmitting}
          />
        </div>

        {error ? (
          <div className="booking-notice booking-notice--error" role="alert">
            {error}
          </div>
        ) : null}

        <div className="booking-actions">
          <button
            type="submit"
            className="booking-btn booking-btn--primary"
            disabled={
              isSubmitting ||
              overlap.hasApprovedConflict ||
              Boolean(venue.isLocked)
            }
          >
            {isSubmitting ? "Submitting..." : "Request Booking"}
          </button>
          <button
            type="button"
            className="booking-btn booking-btn--secondary"
            disabled={isSubmitting}
            onClick={() => {
              setError("");
              onCancel?.();
            }}
          >
            Cancel
          </button>
        </div>
      </form>
    </aside>
  );
}

export default BookingForm;
