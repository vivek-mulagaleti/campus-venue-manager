import { useEffect, useMemo, useState } from "react";
import {
  formatDateLabel,
  formatLocalDate,
  formatTime12Hour,
  getCurrentLocalTime,
} from "../utils/slotUtils";
import {
  fetchAllBookings,
  fetchCampusSchedule,
  fetchMyBookings,
  getBookingErrorMessage,
} from "../services/bookingService";
import "./styles/DashboardPanel.css";

const CATEGORY_ORDER = [
  { id: "CLASSROOM", label: "Classrooms" },
  { id: "LAB", label: "Labs" },
  { id: "AUDITORIUM", label: "Auditoriums" },
];

// Matches the cluster grouping logic used in ApprovalsPanel
function countConflictGroups(bookings) {
  const pending = bookings.filter((b) => b.status === "PENDING");
  const approved = bookings.filter((b) => b.status === "APPROVED");
  const byVenueDate = new Map();

  for (const booking of pending) {
    const key = `${booking.venueId}__${booking.date}`;
    if (!byVenueDate.has(key)) byVenueDate.set(key, []);
    byVenueDate.get(key).push(booking);
  }

  let totalClusters = 0;
  for (const items of byVenueDate.values()) {
    const sorted = [...items].sort((a, b) => {
      const timeCmp = a.startTime.localeCompare(b.startTime);
      return timeCmp !== 0 ? timeCmp : a.endTime.localeCompare(b.endTime);
    });

    const clusters = [];
    for (const item of sorted) {
      const last = clusters[clusters.length - 1];
      if (last && item.startTime < last.maxEnd) {
        last.items.push(item);
        if (item.endTime > last.maxEnd) last.maxEnd = item.endTime;
      } else {
        clusters.push({
          venueId: item.venueId,
          date: item.date,
          minStart: item.startTime,
          maxEnd: item.endTime,
          items: [item],
        });
      }
    }

    for (const cluster of clusters) {
      const hasApprovedOverlap = approved.some(
        (a) =>
          a.venueId === cluster.venueId &&
          a.date === cluster.date &&
          a.startTime < cluster.maxEnd &&
          cluster.minStart < a.endTime,
      );
      if (cluster.items.length > 1 || hasApprovedOverlap) {
        totalClusters += 1;
      }
    }
  }

  return totalClusters;
}

function DashboardPanel({
  userId,
  profile,
  totalVenues = [],
  venuesLoading = false,
  venuesError = "",
  retryCount = 0,
  onRetry,
  onNavigate,
  onOpenRequests,
  onOpenCategoryBookings,
}) {
  const role = profile?.role || "STUDENT";
  const isAdmin = role === "ADMIN";
  const canBook = role === "REQUESTER" || role === "ADMIN";

  const [todayApproved, setTodayApproved] = useState([]);
  const [roleBookings, setRoleBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [localReload, setLocalReload] = useState(0);

  const today = formatLocalDate();
  const currentTime = getCurrentLocalTime();

  useEffect(() => {
    let ignore = false;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      const todayPromise = fetchCampusSchedule(today);
      const secondaryPromise = isAdmin
        ? fetchAllBookings()
        : role === "REQUESTER"
          ? fetchMyBookings(userId)
          : Promise.resolve({ data: [], error: null });

      const [todayRes, secondaryRes] = await Promise.all([
        todayPromise,
        secondaryPromise,
      ]);
      if (ignore) return;

      if (todayRes.error || secondaryRes.error) {
        setError(getBookingErrorMessage(todayRes.error || secondaryRes.error));
        setTodayApproved([]);
        setRoleBookings([]);
      } else {
        setTodayApproved(todayRes.data || []);

        setRoleBookings(secondaryRes.data || []);
      }
      setLoading(false);
    }

    loadDashboard();
    return () => {
      ignore = true;
    };
  }, [today, isAdmin, role, userId, retryCount, localReload]);

  const venueMap = useMemo(
    () => new Map(totalVenues.map((v) => [v.id, v])),
    [totalVenues],
  );

  const activeVenuesCount = useMemo(
    () => totalVenues.filter((v) => !v.isLocked).length,
    [totalVenues],
  );
  const lockedVenuesCount = totalVenues.length - activeVenuesCount;

  const categoryBreakdown = useMemo(
    () =>
      CATEGORY_ORDER.map((cat) => {
        const items = totalVenues.filter((v) => v.type === cat.id);
        const active = items.filter((v) => !v.isLocked).length;
        return { ...cat, total: items.length, active };
      }),
    [totalVenues],
  );

  const adminStats = useMemo(() => {
    if (!isAdmin) return null;
    const pendingCount = roleBookings.filter(
      (b) => b.status === "PENDING",
    ).length;
    const conflictGroupsCount = countConflictGroups(roleBookings);
    return { pendingCount, conflictGroupsCount };
  }, [isAdmin, roleBookings]);

  const requesterStats = useMemo(() => {
    if (role !== "REQUESTER") return null;
    return roleBookings.reduce(
      (acc, booking) => {
        if (booking.status === "PENDING") acc.pending += 1;
        if (booking.status === "APPROVED") acc.approved += 1;
        if (booking.status === "REJECTED") acc.rejected += 1;
        return acc;
      },
      { pending: 0, approved: 0, rejected: 0 },
    );
  }, [role, roleBookings]);

  const kpiCards = useMemo(() => {
    if (isAdmin && adminStats) {
      return [
        {
          id: "pending-approvals",
          label: "Pending Approvals",
          value: adminStats.pendingCount,
          hint:
            adminStats.pendingCount === 0
              ? "Queue is clear"
              : "Waiting for admin review",
          tone: adminStats.pendingCount > 0 ? "warning" : "neutral",
          onClick: () => onNavigate?.("APPROVALS"),
        },
        {
          id: "overlap-clusters",
          label: "Overlap Clusters",
          value: adminStats.conflictGroupsCount,
          hint:
            adminStats.conflictGroupsCount === 0
              ? "No competing slots"
              : "Competing pending windows",
          tone: adminStats.conflictGroupsCount > 0 ? "warning" : "neutral",
          onClick: () => onNavigate?.("APPROVALS"),
        },
        {
          id: "sessions-today",
          label: "Today's Approved",
          value: todayApproved.length,
          hint: formatDateLabel(today),
          tone: "approved",
          onClick: null,
        },
        {
          id: "active-venues",
          label: "Active Venues",
          value: `${activeVenuesCount} / ${totalVenues.length}`,
          hint: `${lockedVenuesCount} inactive`,
          tone: "neutral",
          onClick: () => onNavigate?.("VENUES"),
        },
      ];
    }

    if (role === "REQUESTER" && requesterStats) {
      return [
        {
          id: "my-pending",
          label: "My Pending",
          value: requesterStats.pending,
          hint: "Awaiting decision",
          tone: requesterStats.pending > 0 ? "warning" : "neutral",
          onClick: () => onOpenRequests?.("PENDING"),
        },
        {
          id: "my-approved",
          label: "My Approved",
          value: requesterStats.approved,
          hint: "Confirmed bookings",
          tone: requesterStats.approved > 0 ? "approved" : "neutral",
          onClick: () => onOpenRequests?.("APPROVED"),
        },
        {
          id: "my-rejected",
          label: "My Rejected",
          value: requesterStats.rejected,
          hint: "View reason in Requests",
          tone: requesterStats.rejected > 0 ? "danger" : "neutral",
          onClick: () => onOpenRequests?.("REJECTED"),
        },
        {
          id: "active-venues",
          label: "Active Venues",
          value: `${activeVenuesCount} / ${totalVenues.length}`,
          hint: `${lockedVenuesCount} inactive`,
          tone: "neutral",
          onClick: () => onNavigate?.("VENUES"),
        },
      ];
    }

    const activeRoomsAndLabs = totalVenues.filter(
      (v) => !v.isLocked && (v.type === "CLASSROOM" || v.type === "LAB"),
    ).length;
    const activeAudis = totalVenues.filter(
      (v) => !v.isLocked && v.type === "AUDITORIUM",
    ).length;

    return [
      {
        id: "sessions-today",
        label: "Sessions Today",
        value: todayApproved.length,
        hint: formatDateLabel(today),
        tone: "approved",
        onClick: null,
      },
      {
        id: "active-venues",
        label: "Active Venues",
        value: `${activeVenuesCount} / ${totalVenues.length}`,
        hint: `${lockedVenuesCount} inactive`,
        tone: "neutral",
        onClick: () => onNavigate?.("VENUES"),
      },
      {
        id: "rooms-labs",
        label: "Classrooms & Labs",
        value: activeRoomsAndLabs,
        hint: "Active rooms",
        tone: "neutral",
        onClick: () => onNavigate?.("BOOKINGS"),
      },
      {
        id: "auditoriums",
        label: "Auditoriums",
        value: activeAudis,
        hint: "Active halls",
        tone: "neutral",
        onClick: () => onNavigate?.("VENUES"),
      },
    ];
  }, [
    isAdmin,
    adminStats,
    role,
    requesterStats,
    todayApproved.length,
    today,
    activeVenuesCount,
    lockedVenuesCount,
    totalVenues,
    onNavigate,
    onOpenRequests,
  ]);

  if (venuesError || error) {
    return (
      <div className="empty-state-card state-card--error" role="alert">
        <p>{venuesError || error}</p>
        <button
          type="button"
          className="retry-btn"
          onClick={() => {
            onRetry?.();
            setLocalReload((n) => n + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (venuesLoading || loading) {
    return (
      <div className="empty-state-card" role="status">
        <p>Loading campus overview...</p>
      </div>
    );
  }

  return (
    <section
      className="dashboard-section"
      aria-label="Campus dashboard overview"
    >
      <div className="dashboard-kpi-grid">
        {kpiCards.map((card) => {
          const Tag = card.onClick ? "button" : "div";
          return (
            <Tag
              key={card.id}
              type={card.onClick ? "button" : undefined}
              className={`kpi-card kpi-card--${card.tone} ${
                card.onClick ? "is-clickable" : ""
              }`}
              onClick={card.onClick || undefined}
            >
              <span className="kpi-label">{card.label}</span>
              <span className="kpi-value">{card.value}</span>
              <span className="kpi-hint">{card.hint}</span>
            </Tag>
          );
        })}
      </div>

      <div className="dashboard-lower-grid">
        <div className="dashboard-panel-card">
          <div className="dashboard-panel-header">
            <div>
              <h2>Today's Campus Schedule</h2>
              <p>{formatDateLabel(today)} • Approved sessions</p>
            </div>
            <button
              type="button"
              className="dashboard-refresh-btn"
              onClick={() => setLocalReload((n) => n + 1)}
            >
              ↻ Refresh
            </button>
          </div>

          {todayApproved.length > 0 ? (
            <div className="schedule-feed">
              {todayApproved.map((booking) => {
                const venue = venueMap.get(booking.venueId);
                let sessionState = "upcoming";
                let sessionLabel = "Upcoming";

                if (currentTime >= booking.endTime) {
                  sessionState = "ended";
                  sessionLabel = "Ended";
                } else if (currentTime >= booking.startTime) {
                  sessionState = "live";
                  sessionLabel = "In progress";
                }

                return (
                  <article
                    key={booking.bookingId}
                    className={`schedule-item is-${sessionState}`}
                  >
                    <div className="schedule-time-col">
                      <span className="schedule-time-start">
                        {formatTime12Hour(booking.startTime)}
                      </span>
                      <span className="schedule-time-end">
                        {formatTime12Hour(booking.endTime)}
                      </span>
                    </div>

                    <div className="schedule-details">
                      <div className="schedule-title-row">
                        <h3>{booking.purpose}</h3>
                        <span className={`schedule-badge is-${sessionState}`}>
                          <span
                            className="schedule-badge-dot"
                            aria-hidden="true"
                          />
                          {sessionLabel}
                        </span>
                      </div>
                      <p className="schedule-venue-meta">
                        {venue?.name || "Unknown Venue"} • {venue?.block || "—"}
                      </p>
                      {booking.targetClass?.trim() ? (
                        <span className="schedule-target-tag">
                          {booking.targetClass.trim()}
                        </span>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="schedule-empty">
              <p>No approved sessions scheduled for today.</p>
              <button
                type="button"
                className="inline-link-btn"
                onClick={() => onNavigate?.("BOOKINGS")}
              >
                Open availability grid
              </button>
            </div>
          )}
        </div>

        <div className="dashboard-side-stack">
          <div className="dashboard-panel-card">
            <div className="dashboard-panel-header">
              <div>
                <h2>Quick Actions</h2>
                <p>Jump straight to your main tools</p>
              </div>
            </div>

            <div className="quick-actions-list">
              <button
                type="button"
                className="quick-action-btn"
                onClick={() => onNavigate?.("BOOKINGS")}
              >
                <span>
                  <strong>Browse Slot Grid</strong>
                  <small>Check availability by date and room</small>
                </span>
                <span aria-hidden="true">→</span>
              </button>

              {isAdmin ? (
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => onNavigate?.("APPROVALS")}
                >
                  <span>
                    <strong>Review Approvals</strong>
                    <small>
                      {adminStats?.pendingCount ?? 0} pending request
                      {adminStats?.pendingCount === 1 ? "" : "s"}
                    </small>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              ) : null}

              {canBook ? (
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => onOpenRequests?.("ALL")}
                >
                  <span>
                    <strong>My Submitted Requests</strong>
                    <small>Track statuses, reasons, or cancel pending</small>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              ) : null}

              <button
                type="button"
                className="quick-action-btn"
                onClick={() => onNavigate?.("VENUES")}
              >
                <span>
                  <strong>Room Directory</strong>
                  <small>
                    {isAdmin
                      ? "Inspect capacities, lock, or add rooms"
                      : "Browse campus blocks and capacities"}
                  </small>
                </span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>

          <div className="dashboard-panel-card">
            <div className="dashboard-panel-header">
              <div>
                <h2>Rooms by Category</h2>
                <p>Select a category to view live slots</p>
              </div>
            </div>

            <div className="category-breakdown-list">
              {categoryBreakdown.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className="category-row-btn"
                  onClick={() => onOpenCategoryBookings?.(cat.id)}
                >
                  <span className="category-row-label">{cat.label}</span>
                  <span className="category-row-count">
                    {cat.active} / {cat.total} active
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default DashboardPanel;
