import { checkSlotOverlap } from "../utils/timeUtils";
import {
  TIME_SLOT_GROUPS,
  formatLocalDate,
  getCurrentLocalTime,
} from "../utils/slotUtils";
import "./styles/VenueCard.css";

function VenueCard({
  venue,
  selectedDate,
  existingBookings = [],
  isSelectedVenue = false,
  selectedSlots = [],
  onToggleSlot,
}) {
  const isLocked = Boolean(venue.isLocked);
  const today = formatLocalDate();
  const isPastDate = selectedDate < today;
  const isToday = selectedDate === today;
  const currentTime = getCurrentLocalTime();

  function getSlotState(slot) {
    if (isLocked) {
      return { status: "locked", label: "", disabled: true };
    }

    if (isPastDate || (isToday && slot.startTime <= currentTime)) {
      return { status: "past", label: "", disabled: true };
    }

    const overlap = checkSlotOverlap(
      {
        venueId: venue.id,
        date: selectedDate,
        startTime: slot.startTime,
        endTime: slot.endTime,
      },
      existingBookings
    );

    if (overlap.hasApprovedConflict) {
      return { status: "approved", label: "Approved", disabled: true };
    }

    const isSelected =
      isSelectedVenue && selectedSlots.some((s) => s.id === slot.id);
    const pendingLabel = overlap.hasPendingConflict ? "Pending" : "";

    if (isSelected) {
      return { status: "selected", label: pendingLabel, disabled: false };
    }

    if (overlap.hasPendingConflict) {
      return { status: "pending", label: pendingLabel, disabled: false };
    }

    return { status: "available", label: "", disabled: false };
  }

  return (
    <div className={`venue-card ${isLocked ? "is-locked" : ""}`}>
      <div className="venue-card-header">
        <div className="venue-heading">
          <div className="venue-title-row">
            <h2 className="venue-name">{venue.name}</h2>
            <span
              className={`venue-status-badge ${
                isLocked ? "is-inactive" : "is-active"
              }`}
            >
              {isLocked ? "Inactive" : "Active"}
            </span>
          </div>
          <p className="venue-meta">
            {venue.block} • Capacity: {venue.capacity}
          </p>
        </div>
      </div>

      <div className="slot-groups">
        {TIME_SLOT_GROUPS.map((group) => (
          <div key={group.label} className="slot-group-row">
            <span className="slot-group-label">{group.label}</span>

            <div className="slot-pills">
              {group.slots.map((slot) => {
                const { status, label, disabled } = getSlotState(slot);
                const isSelected = status === "selected";

                return (
                  <button
                    key={slot.id}
                    type="button"
                    className={`slot-pill slot-pill--${status}`}
                    disabled={disabled}
                    aria-pressed={disabled ? undefined : isSelected}
                    onClick={() => {
                      if (!disabled) {
                        onToggleSlot?.(venue, slot);
                      }
                    }}
                  >
                    <span className="slot-time">{slot.label}</span>
                    {label ? (
                      <span className="slot-status-text">
                        <span className="slot-status-dot" aria-hidden="true" />
                        {label}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default VenueCard;
