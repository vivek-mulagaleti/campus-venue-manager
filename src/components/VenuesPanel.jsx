import { useEffect, useMemo, useState } from "react";
import { formatLocalDate } from "../utils/slotUtils";
import {
  createVenue,
  fetchAllBookings,
  getBookingErrorMessage,
  updateVenueLock,
} from "../services/bookingService";
import "./styles/VenuesPanel.css";

const TYPE_FILTERS = [
  { id: "ALL", label: "All" },
  { id: "CLASSROOM", label: "Classrooms" },
  { id: "LAB", label: "Labs" },
  { id: "AUDITORIUM", label: "Auditoriums" },
];

const TYPE_LABELS = {
  CLASSROOM: "Classroom",
  LAB: "Lab",
  AUDITORIUM: "Auditorium",
};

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

function VenuesPanel({
  totalVenues = [],
  venuesLoading = false,
  venuesError = "",
  isAdmin = false,
  retryCount = 0,
  onRetry,
  onCheckSlots,
  onVenueUpdated,
  onVenueCreated,
  onNotify,
}) {
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [upcomingCounts, setUpcomingCounts] = useState(() => new Map());
  const [confirmLockId, setConfirmLockId] = useState(null);
  const [busyVenueId, setBusyVenueId] = useState(null);
  const [cardError, setCardError] = useState({ id: null, text: "" });

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("CLASSROOM");
  const [newBlock, setNewBlock] = useState("");
  const [newCapacity, setNewCapacity] = useState("");
  const [addError, setAddError] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  // Admins load upcoming booking counts so lock warnings reflect real scheduled usage
  useEffect(() => {
    if (!isAdmin) return;
    let ignore = false;

    async function loadUpcomingCounts() {
      const { data, error } = await fetchAllBookings();
      if (ignore || error || !data) return;

      const today = formatLocalDate();
      const counts = new Map();

      for (const booking of data) {
        if (
          booking.date < today ||
          (booking.status !== "APPROVED" && booking.status !== "PENDING")
        ) {
          continue;
        }
        const entry = counts.get(booking.venueId) || {
          approved: 0,
          pending: 0,
        };
        if (booking.status === "APPROVED") entry.approved += 1;
        if (booking.status === "PENDING") entry.pending += 1;
        counts.set(booking.venueId, entry);
      }

      setUpcomingCounts(counts);
    }

    loadUpcomingCounts();
    return () => {
      ignore = true;
    };
  }, [isAdmin, retryCount]);

  const typeCounts = useMemo(
    () =>
      totalVenues.reduce(
        (acc, venue) => {
          acc.ALL += 1;
          if (acc[venue.type] !== undefined) acc[venue.type] += 1;
          return acc;
        },
        { ALL: 0, CLASSROOM: 0, LAB: 0, AUDITORIUM: 0 }
      ),
    [totalVenues]
  );

  const filteredVenues = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return totalVenues.filter((venue) => {
      const matchesType = typeFilter === "ALL" || venue.type === typeFilter;
      const matchesQuery =
        !query ||
        venue.name.toLowerCase().includes(query) ||
        venue.block.toLowerCase().includes(query);
      return matchesType && matchesQuery;
    });
  }, [totalVenues, typeFilter, searchQuery]);

  async function handleToggleLock(venue, nextLocked) {
    if (busyVenueId) return;
    setCardError({ id: null, text: "" });
    setBusyVenueId(venue.id);

    try {
      const { data, error } = await updateVenueLock(venue.id, nextLocked);
      if (error) {
        const message = getBookingErrorMessage(error);
        setCardError({ id: venue.id, text: message });
        onNotify?.({ type: "error", text: message });
        return;
      }

      setConfirmLockId(null);
      onVenueUpdated?.(data);
      onNotify?.({
        type: "success",
        text: nextLocked
          ? `${data.name} locked. New booking requests are paused.`
          : `${data.name} unlocked and open for booking requests.`,
      });
    } finally {
      setBusyVenueId(null);
    }
  }

  async function handleAddVenue(e) {
    e.preventDefault();
    if (isAdding) return;
    setAddError("");

    const cleanName = newName.trim();
    const cleanBlock = newBlock.trim();
    const parsedCapacity = Number(newCapacity);

    if (!cleanName || !cleanBlock) {
      setAddError("Venue name and block are required.");
      return;
    }
    if (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0) {
      setAddError("Capacity must be a positive whole number.");
      return;
    }

    setIsAdding(true);
    try {
      const { data, error } = await createVenue({
        name: cleanName,
        type: newType,
        block: cleanBlock,
        capacity: parsedCapacity,
      });

      if (error) {
        const message =
          error.code === "42501"
            ? "Permission denied. Run the optional admins_insert_venues SQL snippet first."
            : getBookingErrorMessage(error);
        setAddError(message);
        onNotify?.({ type: "error", text: message });
        return;
      }

      onVenueCreated?.(data);
      setNewName("");
      setNewBlock("");
      setNewCapacity("");
      setNewType("CLASSROOM");
      setShowAddForm(false);
      onNotify?.({
        type: "success",
        text: `Added ${data.name} (${TYPE_LABELS[data.type] || data.type}).`,
      });
    } finally {
      setIsAdding(false);
    }
  }

  if (venuesError) {
    return (
      <div className="empty-state-card state-card--error" role="alert">
        <p>{venuesError}</p>
        <button type="button" className="retry-btn" onClick={onRetry}>
          Retry
        </button>
      </div>
    );
  }

  if (venuesLoading) {
    return (
      <div className="empty-state-card" role="status">
        <p>Loading campus venues...</p>
      </div>
    );
  }

  return (
    <section className="venues-directory" aria-label="Campus room directory">
      <div className="venues-toolbar">
        <div
          className="venues-filter-pills"
          role="group"
          aria-label="Filter venues by category"
        >
          {TYPE_FILTERS.map((filter) => {
            const isActive = typeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                className={`requests-filter-pill ${isActive ? "is-active" : ""}`}
                aria-pressed={isActive}
                onClick={() => setTypeFilter(filter.id)}
              >
                <span>{filter.label}</span>
                <span className="requests-filter-count">
                  {typeCounts[filter.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="venues-toolbar-right">
          <input
            type="search"
            className="venues-search-input"
            aria-label="Search venues by name or block"
            placeholder="Search room or block..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {isAdmin ? (
            <button
              type="button"
              className="venues-add-toggle-btn"
              onClick={() => {
                setAddError("");
                setShowAddForm((prev) => !prev);
              }}
            >
              {showAddForm ? "Close Form" : "+ Add Venue"}
            </button>
          ) : null}
        </div>
      </div>

      {isAdmin && showAddForm ? (
        <form className="venues-add-card" onSubmit={handleAddVenue}>
          <div className="venues-add-header">
            <h2>Add New Venue</h2>
            <p>New rooms start unlocked and appear immediately in Bookings.</p>
          </div>

          <div className="venues-add-grid">
            <div className="venues-form-field">
              <label htmlFor="venue-name-input">Venue Name</label>
              <input
                id="venue-name-input"
                type="text"
                placeholder="e.g., Seminar Hall B"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                disabled={isAdding}
                required
              />
            </div>

            <div className="venues-form-field">
              <label htmlFor="venue-type-select">Type</label>
              <select
                id="venue-type-select"
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                disabled={isAdding}
              >
                <option value="CLASSROOM">Classroom</option>
                <option value="LAB">Lab</option>
                <option value="AUDITORIUM">Auditorium</option>
              </select>
            </div>

            <div className="venues-form-field">
              <label htmlFor="venue-block-input">Block</label>
              <input
                id="venue-block-input"
                type="text"
                placeholder="e.g., CSE Block"
                value={newBlock}
                onChange={(e) => setNewBlock(e.target.value)}
                disabled={isAdding}
                required
              />
            </div>

            <div className="venues-form-field">
              <label htmlFor="venue-capacity-input">Capacity (Seats)</label>
              <input
                id="venue-capacity-input"
                type="number"
                min="1"
                step="1"
                placeholder="e.g., 60"
                value={newCapacity}
                onChange={(e) => setNewCapacity(e.target.value)}
                disabled={isAdding}
                required
              />
            </div>
          </div>

          {addError ? (
            <p className="venues-inline-error" role="alert">
              {addError}
            </p>
          ) : null}

          <div className="venues-add-actions">
            <button
              type="button"
              className="venue-dir-btn venue-dir-btn--ghost"
              disabled={isAdding}
              onClick={() => {
                setShowAddForm(false);
                setAddError("");
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="venue-dir-btn venue-dir-btn--primary"
              disabled={isAdding}
            >
              {isAdding ? "Adding..." : "Save Venue"}
            </button>
          </div>
        </form>
      ) : null}

      {filteredVenues.length > 0 ? (
        <div className="venues-grid">
          {filteredVenues.map((venue) => {
            const isLocked = Boolean(venue.isLocked);
            const isBusy = busyVenueId === venue.id;
            const isConfirmingLock = confirmLockId === venue.id;
            const counts = upcomingCounts.get(venue.id) || {
              approved: 0,
              pending: 0,
            };
            const hasUpcoming = counts.approved > 0 || counts.pending > 0;
            const itemError = cardError.id === venue.id ? cardError.text : "";

            return (
              <article
                key={venue.id}
                className={`venue-dir-card ${isLocked ? "is-locked" : ""}`}
              >
                <div className="venue-dir-top">
                  <div className="venue-dir-icon">
                    <VenueTypeIcon type={venue.type} />
                  </div>
                  <span
                    className={`venue-status-badge ${
                      isLocked ? "is-inactive" : "is-active"
                    }`}
                  >
                    {isLocked ? "Inactive" : "Active"}
                  </span>
                </div>

                <div className="venue-dir-body">
                  <h2 className="venue-dir-name">{venue.name}</h2>
                  <p className="venue-dir-meta">
                    {venue.block} • {TYPE_LABELS[venue.type] || venue.type}
                  </p>
                  <p className="venue-dir-capacity">
                    Capacity: <strong>{venue.capacity}</strong> seats
                  </p>
                </div>

                {isAdmin && hasUpcoming ? (
                  <p className="venue-dir-usage">
                    Upcoming:{" "}
                    {counts.approved > 0
                      ? `${counts.approved} approved`
                      : null}
                    {counts.approved > 0 && counts.pending > 0 ? " • " : null}
                    {counts.pending > 0 ? `${counts.pending} pending` : null}
                  </p>
                ) : null}

                {itemError ? (
                  <p className="venues-inline-error" role="alert">
                    {itemError}
                  </p>
                ) : null}

                <div className="venue-dir-footer">
                  {isConfirmingLock ? (
                    <div className="venue-lock-confirm">
                      <p className="venue-lock-warning">
                        {hasUpcoming
                          ? `This room has upcoming bookings (${counts.approved} approved, ${counts.pending} pending). Locking pauses new requests only.`
                          : "Lock this venue so no new booking requests can be submitted?"}
                      </p>
                      <div className="venue-lock-confirm-btns">
                        <button
                          type="button"
                          className="venue-dir-btn venue-dir-btn--ghost"
                          disabled={isBusy}
                          onClick={() => {
                            setConfirmLockId(null);
                            setCardError({ id: null, text: "" });
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="venue-dir-btn venue-dir-btn--danger"
                          disabled={isBusy}
                          onClick={() => handleToggleLock(venue, true)}
                        >
                          {isBusy ? "Locking..." : "Confirm Lock"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="venue-dir-actions">
                      <button
                        type="button"
                        className="venue-dir-btn venue-dir-btn--link"
                        onClick={() => onCheckSlots?.(venue)}
                      >
                        Check Slots →
                      </button>

                      {isAdmin ? (
                        isLocked ? (
                          <button
                            type="button"
                            className="venue-dir-btn venue-dir-btn--unlock"
                            disabled={Boolean(busyVenueId)}
                            onClick={() => handleToggleLock(venue, false)}
                          >
                            {isBusy ? "Unlocking..." : "Unlock"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="venue-dir-btn venue-dir-btn--lock"
                            disabled={Boolean(busyVenueId)}
                            onClick={() => {
                              setCardError({ id: null, text: "" });
                              setConfirmLockId(venue.id);
                            }}
                          >
                            Lock
                          </button>
                        )
                      ) : null}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state-card">
          <p>No venues match your current filter.</p>
          <button
            type="button"
            className="inline-link-btn requests-reset-link"
            onClick={() => {
              setTypeFilter("ALL");
              setSearchQuery("");
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}

export default VenuesPanel;
