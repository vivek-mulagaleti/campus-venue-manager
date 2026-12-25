import { useEffect, useState } from "react";
import VenueCard from "../components/VenueCard";
import BookingForm from "../components/BookingForm";
import RequestCard from "../components/RequestCard";
import ApprovalsPanel from "../components/ApprovalsPanel";
import VenuesPanel from "../components/VenuesPanel";
import DashboardPanel from "../components/DashboardPanel";
import { formatLocalDate, getUpcomingDays } from "../utils/slotUtils";
import {
  cancelBooking,
  createBooking,
  fetchMyBookings,
  fetchSlotAvailability,
  fetchVenues,
  getBookingErrorMessage,
  subscribeToBookings,
} from "../services/bookingService";
import "../components/styles/RequesterDashboard.css";
import logo from "../assets/logo.jpg";

const ALL_NAV_ITEMS = [
  { id: "DASHBOARD", label: "Dashboard", roles: ["STUDENT", "REQUESTER", "ADMIN"] },
  { id: "BOOKINGS", label: "Bookings", roles: ["STUDENT", "REQUESTER", "ADMIN"] },
  { id: "VENUES", label: "Venues", roles: ["STUDENT", "REQUESTER", "ADMIN"] },
  { id: "REQUESTS", label: "Requests", roles: ["REQUESTER", "ADMIN"] },
  { id: "APPROVALS", label: "Approvals", roles: ["ADMIN"] },
];

const REQUEST_FILTERS = [
  { id: "ALL", label: "All" },
  { id: "PENDING", label: "Pending" },
  { id: "APPROVED", label: "Approved" },
  { id: "REJECTED", label: "Rejected" },
  { id: "REVOKED", label: "Revoked" },
  { id: "CANCELLED", label: "Cancelled" },
];

const VIEW_META = {
  DASHBOARD: { title: "Dashboard", crumb: "Overview" },
  BOOKINGS: { title: "Bookings", crumb: "New Booking" },
  VENUES: { title: "Venues", crumb: "Room Directory" },
  REQUESTS: { title: "Requests", crumb: "My Submitted Requests" },
  APPROVALS: { title: "Approvals", crumb: "Admin Queue" },
};

const ROLE_LABELS = {
  STUDENT: "Student",
  REQUESTER: "Requester",
  ADMIN: "Admin",
};

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function NavIcon({ id }) {
  if (id === "DASHBOARD") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (id === "BOOKINGS") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </svg>
    );
  }
  if (id === "VENUES") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 21V8l8-5 8 5v13M9 21v-6h6v6M9 11h.01M15 11h.01" />
      </svg>
    );
  }
  if (id === "REQUESTS") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
        <path d="M14 2v5h5M9 13h6M9 17h4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.5 2.3 2.3 4.7-5.3" />
    </svg>
  );
}

function RequesterDashboard({ user, profile, onSignOut }) {
  const role = profile?.role || "STUDENT";
  const isAdmin = role === "ADMIN";
  const canBook = role === "REQUESTER" || role === "ADMIN";
  const navItems = ALL_NAV_ITEMS.filter((item) => item.roles.includes(role));

  const [totalVenues, setTotalVenues] = useState([]);
  const [venuesLoading, setVenuesLoading] = useState(true);
  const [venuesError, setVenuesError] = useState("");

  const [dailyBookings, setDailyBookings] = useState([]);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [dailyError, setDailyError] = useState("");

  const [myBookings, setMyBookings] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState("");
  const [requestStatusFilter, setRequestStatusFilter] = useState("ALL");

  const [retryCount, setRetryCount] = useState(0);

  const [mode, setMode] = useState("BOOKINGS");
  const [selectedType, setSelectedType] = useState("ALL");
  const [selectedDate, setSelectedDate] = useState(() => formatLocalDate());
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [feedback, setFeedback] = useState(null);

  const today = formatLocalDate();
  const upcomingDays = getUpcomingDays(7);
  const isCustomDate = !upcomingDays.some(
    (day) => day.dateStr === selectedDate
  );

  // Keep user on an allowed tab if role changes
  useEffect(() => {
    const allowed = ALL_NAV_ITEMS.some(
      (item) => item.id === mode && item.roles.includes(role)
    );
    if (!allowed) {
      setMode("BOOKINGS");
    }
  }, [role, mode]);

  // 1. Load venues once on mount (or on Retry)
  useEffect(() => {
    let ignore = false;

    async function loadVenues() {
      setVenuesLoading(true);
      setVenuesError("");

      const { data, error } = await fetchVenues();
      if (ignore) return;

      if (error) {
        setVenuesError(getBookingErrorMessage(error));
        setTotalVenues([]);
      } else {
        setTotalVenues(data);
      }
      setVenuesLoading(false);
    }

    loadVenues();
    return () => {
      ignore = true;
    };
  }, [retryCount]);

  // 2. Load privacy-safe slot availability for the selected date
  useEffect(() => {
    if (mode !== "BOOKINGS") return;
    let ignore = false;

    async function loadDailyBookings() {
      setDailyLoading(true);
      setDailyError("");

      const { data, error } = await fetchSlotAvailability(selectedDate);
      if (ignore) return;

      if (error) {
        setDailyError(getBookingErrorMessage(error));
        setDailyBookings([]);
      } else {
        setDailyBookings(data);
      }
      setDailyLoading(false);
    }

    loadDailyBookings();
    return () => {
      ignore = true;
    };
  }, [selectedDate, mode, retryCount]);

  // 3. Load only the signed-in user's submitted requests
  useEffect(() => {
    if (mode !== "REQUESTS" || !canBook) return;
    let ignore = false;

    async function loadMyBookings() {
      setRequestsLoading(true);
      setRequestsError("");

      const { data, error } = await fetchMyBookings(user.id);
      if (ignore) return;

      if (error) {
        setRequestsError(getBookingErrorMessage(error));
        setMyBookings([]);
      } else {
        setMyBookings(data);
      }
      setRequestsLoading(false);
    }

    loadMyBookings();
    return () => {
      ignore = true;
    };
  }, [mode, user.id, canBook, retryCount]);

  // 4. Refresh slot grid whenever user switches back to this browser tab
  useEffect(() => {
    if (mode !== "BOOKINGS") return;
    let active = true;

    async function refreshAvailability() {
      const { data, error } = await fetchSlotAvailability(selectedDate);
      if (!active || error || !data) return;
      setDailyBookings(data);
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        refreshAvailability();
      }
    }

    window.addEventListener("focus", refreshAvailability);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.removeEventListener("focus", refreshAvailability);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [mode, selectedDate]);

  // 5. Live updates for own requests (and Admin sees all changes)
  useEffect(() => {
    if (!canBook) return;
    let active = true;

    async function refreshMyRequests() {
      if (mode !== "REQUESTS") return;
      const { data, error } = await fetchMyBookings(user.id);
      if (!active || error || !data) return;
      setMyBookings(data);
    }

    async function refreshCurrentSlots() {
      if (mode !== "BOOKINGS") return;
      const { data, error } = await fetchSlotAvailability(selectedDate);
      if (!active || error || !data) return;
      setDailyBookings(data);
    }

    const unsubscribe = subscribeToBookings(() => {
      refreshMyRequests();
      refreshCurrentSlots();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [canBook, mode, user.id, selectedDate]);

  // Auto-dismiss toast notifications after 5 seconds
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => {
      setFeedback(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const filteredVenues =
    selectedType === "ALL"
      ? totalVenues
      : totalVenues.filter((venue) => venue.type === selectedType);

  const statusCounts = myBookings.reduce(
    (acc, booking) => {
      acc.ALL += 1;
      const key = String(booking.status || "").toUpperCase();
      if (acc[key] !== undefined) {
        acc[key] += 1;
      }
      return acc;
    },
    {
      ALL: 0,
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      REVOKED: 0,
      CANCELLED: 0,
    }
  );

  const filteredRequests =
    requestStatusFilter === "ALL"
      ? myBookings
      : myBookings.filter(
          (booking) =>
            String(booking.status || "").toUpperCase() === requestStatusFilter
        );

  function clearSelection() {
    setSelectedVenue(null);
    setSelectedSlots([]);
  }

  function handleModeChange(nextMode) {
    setMode(nextMode);
    setFeedback(null);
    if (nextMode !== "BOOKINGS") {
      clearSelection();
    }
  }

  function handleOpenRequests(status = "ALL") {
    setRequestStatusFilter(status);
    setMode("REQUESTS");
    setFeedback(null);
    clearSelection();
  }

  function handleOpenCategoryBookings(venueType = "ALL") {
    setSelectedType(venueType);
    setMode("BOOKINGS");
    setFeedback(null);
    clearSelection();
  }

  function handleVenueUpdated(updatedVenue) {
    setTotalVenues((prev) =>
      prev.map((venue) => (venue.id === updatedVenue.id ? updatedVenue : venue))
    );
  }

  function handleVenueCreated(newVenue) {
    setTotalVenues((prev) =>
      [...prev, newVenue].sort((a, b) => a.id - b.id)
    );
  }

  function handleTypeChange(e) {
    setSelectedType(e.target.value);
    setFeedback(null);
    clearSelection();
  }

  function handleDateChange(dateStr) {
    if (!dateStr) return;
    setSelectedDate(dateStr);
    setFeedback(null);
    clearSelection();
  }

  function handleReset() {
    setSelectedType("ALL");
    setSelectedDate(formatLocalDate());
    setFeedback(null);
    clearSelection();
  }

  function handleToggleSlot(venue, slot) {
    if (venue.isLocked || dailyLoading || venuesLoading) return;

    if (!canBook) {
      setFeedback({
        type: "info",
        text: "Student accounts can view room availability only.",
      });
      return;
    }

    setFeedback(null);

    if (selectedVenue?.id !== venue.id) {
      setSelectedVenue(venue);
      setSelectedSlots([slot]);
      return;
    }

    const sorted = [...selectedSlots].sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    );
    const existingIndex = sorted.findIndex((s) => s.id === slot.id);

    if (existingIndex !== -1) {
      let nextSlots;
      if (existingIndex === 0 || existingIndex === sorted.length - 1) {
        nextSlots = sorted.filter((s) => s.id !== slot.id);
      } else {
        nextSlots = sorted.slice(0, existingIndex);
        setFeedback({
          type: "info",
          text: "Removed the middle slot and trimmed later pills to keep your time range consecutive.",
        });
      }

      setSelectedSlots(nextSlots);
      if (nextSlots.length === 0) {
        setSelectedVenue(null);
      }
      return;
    }

    if (sorted.length === 0) {
      setSelectedSlots([slot]);
      return;
    }

    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const isAdjacent =
      slot.endTime === first.startTime || slot.startTime === last.endTime;

    if (isAdjacent) {
      const nextSlots = [...sorted, slot].sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
      );
      setSelectedSlots(nextSlots);
    } else {
      setSelectedSlots([slot]);
      setFeedback({
        type: "info",
        text: "Slots must be consecutive—started a new selection from the clicked time.",
      });
    }
  }

  async function handleSubmitBooking(draftBooking) {
    if (!canBook) {
      return {
        ok: false,
        error: "Student accounts do not have permission to submit bookings.",
      };
    }

    const { data, error } = await createBooking(draftBooking, user.id);

    if (error) {
      return { ok: false, error: getBookingErrorMessage(error) };
    }

    if (data.date === selectedDate) {
      setDailyBookings((prev) => [...prev, data]);
    }
    clearSelection();
    setFeedback({
      type: "success",
      text: "Booking request saved as Pending.",
      actionLabel: "View Requests",
      actionType: "VIEW_PENDING_REQUESTS",
    });
    return { ok: true };
  }

  async function handleCancelBooking(bookingId) {
    const { data, error } = await cancelBooking(bookingId);

    if (error) {
      const message = getBookingErrorMessage(error);
      setFeedback({ type: "error", text: message });
      return { ok: false, error: message };
    }

    setMyBookings((prev) =>
      prev.map((item) => (item.bookingId === bookingId ? data : item))
    );
    setDailyBookings((prev) =>
      prev.map((item) => (item.bookingId === bookingId ? data : item))
    );
    setFeedback({
      type: "success",
      text: "Request cancelled. That slot is available again.",
    });
    return { ok: true };
  }

  function handleToastAction() {
    if (feedback?.actionType === "VIEW_PENDING_REQUESTS") {
      handleOpenRequests("PENDING");
    }
  }

  const activeMeta = VIEW_META[mode] || VIEW_META.BOOKINGS;
  const isBookingsBusy = venuesLoading || dailyLoading;
  const bookingsError = venuesError || dailyError;
  const displayName = profile?.fullName || user?.email || "Campus User";

  return (
    <div className="campus-layout">
      <aside className="campus-sidebar" aria-label="Main navigation">
        <div className="campus-brand">
          <div className="brand-logo">
            <img src={logo} alt="Anurag University" />
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const isActive = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-link ${isActive ? "is-active" : ""}`}
                aria-current={isActive ? "page" : undefined}
                onClick={() => handleModeChange(item.id)}
              >
                <span className="sidebar-icon">
                  <NavIcon id={item.id} />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-user-avatar" aria-hidden="true">
              {getInitials(displayName)}
            </div>
            <div className="sidebar-user-info">
              <p className="sidebar-user-name" title={displayName}>
                {displayName}
              </p>
              <span className={`sidebar-role-badge is-${role.toLowerCase()}`}>
                {ROLE_LABELS[role] || role}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-signout-btn"
            onClick={onSignOut}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <main className="campus-main">
        <header className="campus-header">
          <h1 className="page-title">{activeMeta.title}</h1>
          <p className="page-breadcrumb">
            Home <span>&gt;</span>{" "}
            <strong className="breadcrumb-current">{activeMeta.crumb}</strong>
          </p>
        </header>

        {mode === "DASHBOARD" ? (
          <DashboardPanel
            userId={user.id}
            profile={profile}
            totalVenues={totalVenues}
            venuesLoading={venuesLoading}
            venuesError={venuesError}
            retryCount={retryCount}
            onRetry={() => setRetryCount((n) => n + 1)}
            onNavigate={handleModeChange}
            onOpenRequests={handleOpenRequests}
            onOpenCategoryBookings={handleOpenCategoryBookings}
          />
        ) : null}

        {mode === "BOOKINGS" ? (
          <>
            <section
              className="filter-toolbar"
              aria-label="Filter venues and date"
            >
              <div className="filter-controls">
                <select
                  className="filter-select"
                  aria-label="Filter by venue type"
                  value={selectedType}
                  onChange={handleTypeChange}
                >
                  <option value="ALL">All Venues</option>
                  <option value="CLASSROOM">Classroom</option>
                  <option value="LAB">Lab</option>
                  <option value="AUDITORIUM">Auditorium</option>
                </select>

                <label
                  className={`date-custom-pill ${isCustomDate ? "is-active" : ""}`}
                  htmlFor="custom-date-picker"
                >
                  <span>Custom</span>
                  <input
                    id="custom-date-picker"
                    type="date"
                    className="date-custom-input"
                    min={today}
                    value={selectedDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                  />
                </label>

                <div
                  className="date-strip"
                  role="group"
                  aria-label="Quick date selector"
                >
                  {upcomingDays.map((day) => {
                    const isSelected = selectedDate === day.dateStr;
                    return (
                      <button
                        key={day.key}
                        type="button"
                        className={`date-pill ${isSelected ? "is-active" : ""}`}
                        aria-pressed={isSelected}
                        onClick={() => handleDateChange(day.dateStr)}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button type="button" className="reset-btn" onClick={handleReset}>
                ↺ Reset
              </button>
            </section>

            <div className="booking-workspace">
              <section className="venues-column" aria-label="Available venues">
                <div className="slot-legend" aria-label="Slot status legend">
                  <span className="legend-item">
                    <span
                      className="legend-swatch legend-swatch--available"
                      aria-hidden="true"
                    />
                    Available
                  </span>
                  <span className="legend-item">
                    <span
                      className="legend-swatch legend-swatch--selected"
                      aria-hidden="true"
                    />
                    Selected
                  </span>
                  <span className="legend-item">
                    <span
                      className="legend-swatch legend-swatch--approved"
                      aria-hidden="true"
                    />
                    Approved
                  </span>
                  <span className="legend-item">
                    <span
                      className="legend-swatch legend-swatch--pending"
                      aria-hidden="true"
                    />
                    Pending
                  </span>
                  <span className="legend-item">
                    <span
                      className="legend-swatch legend-swatch--unavailable"
                      aria-hidden="true"
                    />
                    Past / Inactive
                  </span>
                </div>

                {bookingsError ? (
                  <div
                    className="empty-state-card state-card--error"
                    role="alert"
                  >
                    <p>{bookingsError}</p>
                    <button
                      type="button"
                      className="retry-btn"
                      onClick={() => setRetryCount((n) => n + 1)}
                    >
                      Retry
                    </button>
                  </div>
                ) : isBookingsBusy ? (
                  <div className="empty-state-card" role="status">
                    <p>Loading venue availability...</p>
                  </div>
                ) : filteredVenues.length > 0 ? (
                  filteredVenues.map((venue) => (
                    <VenueCard
                      key={venue.id}
                      venue={venue}
                      selectedDate={selectedDate}
                      existingBookings={dailyBookings}
                      isSelectedVenue={selectedVenue?.id === venue.id}
                      selectedSlots={
                        selectedVenue?.id === venue.id ? selectedSlots : []
                      }
                      onToggleSlot={handleToggleSlot}
                    />
                  ))
                ) : (
                  <div className="empty-state-card">
                    <p>No venues match the selected category.</p>
                  </div>
                )}
              </section>

              {canBook ? (
                <BookingForm
                  key={selectedVenue?.id ?? "empty"}
                  venue={selectedVenue}
                  selectedDate={selectedDate}
                  selectedSlots={selectedSlots}
                  existingBookings={dailyBookings}
                  onSubmitBooking={handleSubmitBooking}
                  onCancel={() => {
                    setFeedback(null);
                    clearSelection();
                  }}
                />
              ) : (
                <aside className="booking-panel booking-panel--empty">
                  <div className="booking-panel-header">
                    <h2>View-Only Access</h2>
                  </div>
                  <div className="booking-empty-state">
                    <p className="booking-empty-title">Student account</p>
                    <p className="booking-empty-text">
                      You can browse live room availability. Ask an Admin if you
                      need Requester permissions.
                    </p>
                  </div>
                </aside>
              )}
            </div>
          </>
        ) : null}

        {mode === "VENUES" ? (
          <VenuesPanel
            totalVenues={totalVenues}
            venuesLoading={venuesLoading}
            venuesError={venuesError}
            isAdmin={isAdmin}
            retryCount={retryCount}
            onRetry={() => setRetryCount((n) => n + 1)}
            onCheckSlots={(venue) => handleOpenCategoryBookings(venue.type)}
            onVenueUpdated={handleVenueUpdated}
            onVenueCreated={handleVenueCreated}
            onNotify={setFeedback}
          />
        ) : null}

        {mode === "REQUESTS" && canBook ? (
          <section
            className="requests-section"
            aria-label="My submitted requests"
          >
            {venuesError || requestsError ? (
              <div className="empty-state-card state-card--error" role="alert">
                <p>{venuesError || requestsError}</p>
                <button
                  type="button"
                  className="retry-btn"
                  onClick={() => setRetryCount((n) => n + 1)}
                >
                  Retry
                </button>
              </div>
            ) : venuesLoading || requestsLoading ? (
              <div className="empty-state-card" role="status">
                <p>Loading your submitted requests...</p>
              </div>
            ) : myBookings.length > 0 ? (
              <>
                <div
                  className="requests-filter-bar"
                  role="group"
                  aria-label="Filter requests by status"
                >
                  {REQUEST_FILTERS.map((filter) => {
                    const isActive = requestStatusFilter === filter.id;
                    return (
                      <button
                        key={filter.id}
                        type="button"
                        className={`requests-filter-pill ${
                          isActive ? "is-active" : ""
                        }`}
                        aria-pressed={isActive}
                        onClick={() => setRequestStatusFilter(filter.id)}
                      >
                        <span>{filter.label}</span>
                        <span className="requests-filter-count">
                          {statusCounts[filter.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {filteredRequests.length > 0 ? (
                  <div className="requests-grid">
                    {filteredRequests.map((booking) => (
                      <RequestCard
                        key={booking.bookingId}
                        booking={booking}
                        totalVenues={totalVenues}
                        onCancelBooking={handleCancelBooking}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-card">
                    <p>
                      No {requestStatusFilter.toLowerCase()} requests found.
                    </p>
                    <button
                      type="button"
                      className="inline-link-btn requests-reset-link"
                      onClick={() => setRequestStatusFilter("ALL")}
                    >
                      Show all requests
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="empty-state-card">
                <p>You haven't submitted any booking requests yet.</p>
                <button
                  type="button"
                  className="inline-link-btn requests-reset-link"
                  onClick={() => handleModeChange("BOOKINGS")}
                >
                  Request a venue slot
                </button>
              </div>
            )}
          </section>
        ) : null}

        {mode === "APPROVALS" && isAdmin ? (
          <ApprovalsPanel
            totalVenues={totalVenues}
            venuesLoading={venuesLoading}
            venuesError={venuesError}
            adminId={user.id}
            retryCount={retryCount}
            onRetry={() => setRetryCount((n) => n + 1)}
            onNotify={setFeedback}
          />
        ) : null}
      </main>

      {feedback ? (
        <div
          className={`toast-notification toast-notification--${feedback.type}`}
          role={feedback.type === "error" ? "alert" : "status"}
          aria-live={feedback.type === "error" ? "assertive" : "polite"}
        >
          <span className="toast-accent-dot" aria-hidden="true" />
          <div className="toast-body">
            <p className="toast-message">{feedback.text}</p>
            {feedback.actionLabel ? (
              <button
                type="button"
                className="toast-action-btn"
                onClick={handleToastAction}
              >
                {feedback.actionLabel} →
              </button>
            ) : null}
          </div>
          <button
            type="button"
            className="toast-dismiss"
            aria-label="Dismiss notification"
            onClick={() => setFeedback(null)}
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default RequesterDashboard;
