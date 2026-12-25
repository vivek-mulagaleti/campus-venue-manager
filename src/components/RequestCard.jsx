import { useState } from "react";
import { formatDateLabel, formatTime12Hour } from "../utils/slotUtils";
import "./styles/RequestCard.css";

function VenueTypeIcon({ type }) {
  if (type === "LAB") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </svg>
    );
  }
  if (type === "AUDITORIUM") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 20h18M5 20V8l7-4 7 4v12M9 20v-5h6v5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M9 9h6M9 13h6M9 17h3" />
    </svg>
  );
}

function RequestCard({ booking, totalVenues, onCancelBooking }) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const matchedVenue = totalVenues.find((v) => v.id === booking.venueId);
  const statusKey = String(booking.status || "PENDING").toLowerCase();
  const statusLabel = statusKey.charAt(0).toUpperCase() + statusKey.slice(1);
  const cleanTarget = booking.targetClass?.trim();
  const canCancel = booking.status === "PENDING" && Boolean(onCancelBooking);

  const dateText = booking.date
    ? formatDateLabel(booking.date)
    : "Date not set";
  const startText =
    formatTime12Hour(booking.startTime) || booking.startTime || "—";
  const endText = formatTime12Hour(booking.endTime) || booking.endTime || "—";

  async function handleConfirmCancel() {
    if (isCancelling) return;
    setCancelError("");
    setIsCancelling(true);

    try {
      const result = await onCancelBooking(booking.bookingId);
      if (!result?.ok) {
        setCancelError(result?.error || "Could not cancel this request.");
        setConfirmingCancel(false);
        return;
      }
      setConfirmingCancel(false);
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <article className={`request-card request-card--${statusKey}`}>
      <header className="request-card-top">
        <span className="request-date">{dateText}</span>
        <span className={`request-status request-status--${statusKey}`}>
          <span className="request-status-dot" aria-hidden="true" />
          {statusLabel}
        </span>
      </header>

      <div className="request-venue-row">
        <div className="request-venue-icon">
          <VenueTypeIcon type={matchedVenue?.type} />
        </div>
        <div className="request-venue-info">
          <h2 className="request-venue-name">
            {matchedVenue?.name || "Unknown Venue"}
          </h2>
          <p className="request-venue-block">{matchedVenue?.block || "—"}</p>
        </div>
      </div>

      {booking.purpose ? (
        <p className="request-purpose">{booking.purpose}</p>
      ) : null}

      {cleanTarget ? (
        <p className="request-target-tag" title="Targeted Group">
          {cleanTarget}
        </p>
      ) : null}

      {(statusKey === "rejected" || statusKey === "revoked") &&
      booking.rejectionReason?.trim() ? (
        <div
          className={`request-rejection-note ${
            statusKey === "revoked" ? "is-revoked" : ""
          }`}
          role="note"
        >
          <span className="request-rejection-label">
            {statusKey === "revoked" ? "Revoked Reason" : "Reason"}
          </span>
          <p className="request-rejection-text">{booking.rejectionReason}</p>
        </div>
      ) : null}

      <div className="request-card-bottom">
        <div
          className="request-time-row"
          aria-label={`From ${startText} to ${endText}`}
        >
          <span className="request-time">{startText}</span>
          <span className="request-time-line" aria-hidden="true" />
          <span className="request-time">{endText}</span>
        </div>

        {cancelError ? (
          <p className="request-cancel-error" role="alert">
            {cancelError}
          </p>
        ) : null}

        {canCancel ? (
          <div className="request-card-actions">
            {confirmingCancel ? (
              <div className="request-confirm-row">
                <span className="request-confirm-label">Cancel request?</span>
                <div className="request-confirm-btns">
                  <button
                    type="button"
                    className="request-action-btn request-action-btn--ghost"
                    disabled={isCancelling}
                    onClick={() => {
                      setConfirmingCancel(false);
                      setCancelError("");
                    }}
                  >
                    Keep
                  </button>
                  <button
                    type="button"
                    className="request-action-btn request-action-btn--danger"
                    disabled={isCancelling}
                    onClick={handleConfirmCancel}
                  >
                    {isCancelling ? "Cancelling..." : "Yes, cancel"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="request-action-btn request-action-btn--cancel"
                onClick={() => {
                  setCancelError("");
                  setConfirmingCancel(true);
                }}
              >
                Cancel Request
              </button>
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export default RequestCard;
