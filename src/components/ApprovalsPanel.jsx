import { useEffect, useMemo, useRef, useState } from "react";
import { formatDateLabel, formatTime12Hour } from "../utils/slotUtils";
import {
  approveBookingWithConflicts,
  fetchAdminApprovalsData,
  getBookingErrorMessage,
  rejectBooking,
  revokeBooking,
  subscribeToBookings,
} from "../services/bookingService";
import "./styles/ApprovalsPanel.css";

const APPROVAL_FILTERS = [
  { id: "PENDING", label: "Pending" },
  { id: "APPROVED", label: "Approved" },
  { id: "REJECTED", label: "Rejected" },
  { id: "REVOKED", label: "Revoked" },
  { id: "CANCELLED", label: "Cancelled" },
  { id: "ALL", label: "All" },
];

function doBookingsOverlap(a, b) {
  return (
    a.venueId === b.venueId &&
    a.date === b.date &&
    a.startTime < b.endTime &&
    b.startTime < a.endTime
  );
}

function buildAutoRejectPreview(booking) {
  const targetPart = booking.targetClass?.trim()
    ? ` for ${booking.targetClass.trim()}`
    : "";
  const requesterLabel =
    booking.requesterName && booking.requesterName !== "Seeded / Unassigned"
      ? booking.requesterName
      : "another requester";
  return `Auto-rejected: slot was approved for "${booking.purpose}"${targetPart} (requested by ${requesterLabel}).`;
}

function buildPendingGroups(pendingBookings, approvedBookings) {
  const byVenueDate = new Map();

  for (const booking of pendingBookings) {
    const key = `${booking.venueId}__${booking.date}`;
    if (!byVenueDate.has(key)) {
      byVenueDate.set(key, []);
    }
    byVenueDate.get(key).push(booking);
  }

  const conflictGroups = [];
  const standalone = [];

  for (const [key, items] of byVenueDate.entries()) {
    const sorted = [...items].sort((a, b) => {
      const timeCmp = a.startTime.localeCompare(b.startTime);
      return timeCmp !== 0 ? timeCmp : a.endTime.localeCompare(b.endTime);
    });

    const clusters = [];
    for (const item of sorted) {
      const lastCluster = clusters[clusters.length - 1];
      if (lastCluster && item.startTime < lastCluster.maxEnd) {
        lastCluster.items.push(item);
        if (item.endTime > lastCluster.maxEnd) {
          lastCluster.maxEnd = item.endTime;
        }
      } else {
        clusters.push({
          key: `${key}__${item.bookingId}`,
          venueId: item.venueId,
          date: item.date,
          minStart: item.startTime,
          maxEnd: item.endTime,
          items: [item],
        });
      }
    }

    for (const cluster of clusters) {
      const approvedConflicts = approvedBookings.filter(
        (approved) =>
          approved.venueId === cluster.venueId &&
          approved.date === cluster.date &&
          approved.startTime < cluster.maxEnd &&
          cluster.minStart < approved.endTime
      );

      if (cluster.items.length > 1 || approvedConflicts.length > 0) {
        conflictGroups.push({
          ...cluster,
          approvedConflicts,
        });
      } else {
        standalone.push(cluster.items[0]);
      }
    }
  }

  return { conflictGroups, standalone };
}

function ApprovalsPanel({
  totalVenues = [],
  venuesLoading = false,
  venuesError = "",
  adminId,
  retryCount = 0,
  onRetry,
  onNotify,
}) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [localReload, setLocalReload] = useState(0);
  const [hasRemoteChanges, setHasRemoteChanges] = useState(false);

  const [confirmApproveId, setConfirmApproveId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [revokingId, setRevokingId] = useState(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [rowError, setRowError] = useState({ id: null, text: "" });

  const hasOpenActionRef = useRef(false);
  useEffect(() => {
    hasOpenActionRef.current = Boolean(
      confirmApproveId || rejectingId || revokingId || busyId
    );
  }, [confirmApproveId, rejectingId, revokingId, busyId]);

  useEffect(() => {
    let ignore = false;

    async function loadApprovals() {
      setLoading(true);
      setError("");

      const { data, error: fetchError } = await fetchAdminApprovalsData();
      if (ignore) return;

      if (fetchError) {
        setError(getBookingErrorMessage(fetchError));
        setBookings([]);
      } else {
        setBookings(data);
        setHasRemoteChanges(false);
      }
      setLoading(false);
    }

    loadApprovals();
    return () => {
      ignore = true;
    };
  }, [retryCount, localReload]);

  // Live updates via Realtime (silent reload when idle; prompt banner if typing)
  useEffect(() => {
    let active = true;

    async function silentRefresh() {
      const { data, error: fetchError } = await fetchAdminApprovalsData();
      if (!active || fetchError || !data) return;
      setBookings(data);
      setHasRemoteChanges(false);
    }

    const unsubscribe = subscribeToBookings(() => {
      if (hasOpenActionRef.current) {
        setHasRemoteChanges(true);
      } else {
        silentRefresh();
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const venueMap = useMemo(
    () => new Map(totalVenues.map((v) => [v.id, v])),
    [totalVenues]
  );

  const statusCounts = useMemo(
    () =>
      bookings.reduce(
        (acc, booking) => {
          acc.ALL += 1;
          const key = String(booking.status || "").toUpperCase();
          if (acc[key] !== undefined) acc[key] += 1;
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
      ),
    [bookings]
  );

  const pendingBookings = useMemo(
    () => bookings.filter((b) => b.status === "PENDING"),
    [bookings]
  );

  const approvedBookings = useMemo(
    () => bookings.filter((b) => b.status === "APPROVED"),
    [bookings]
  );

  const { conflictGroups, standalone } = useMemo(
    () => buildPendingGroups(pendingBookings, approvedBookings),
    [pendingBookings, approvedBookings]
  );

  const filteredHistory = useMemo(() => {
    if (statusFilter === "ALL") return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  function resetActionState() {
    setConfirmApproveId(null);
    setRejectingId(null);
    setRejectReason("");
    setRevokingId(null);
    setRevokeReason("");
    setRowError({ id: null, text: "" });
  }

  function handleFilterChange(nextFilter) {
    setStatusFilter(nextFilter);
    resetActionState();
  }

  function openRejectBox(booking, approvedOverlap) {
    setConfirmApproveId(null);
    setRevokingId(null);
    setRowError({ id: null, text: "" });
    setRejectingId(booking.bookingId);

    if (approvedOverlap) {
      const range = `${formatTime12Hour(
        approvedOverlap.startTime
      )} - ${formatTime12Hour(approvedOverlap.endTime)}`;
      setRejectReason(
        `Conflicts with approved booking "${approvedOverlap.purpose}" (${range}).`
      );
    } else {
      setRejectReason("");
    }
  }

  async function handleConfirmApprove(booking) {
    if (busyId) return;
    setRowError({ id: null, text: "" });
    setBusyId(booking.bookingId);

    try {
      const { data, error: rpcError } = await approveBookingWithConflicts(
        booking.bookingId
      );

      if (rpcError) {
        const message = getBookingErrorMessage(rpcError);
        setRowError({ id: booking.bookingId, text: message });
        onNotify?.({ type: "error", text: message });

        if (["23P01", "P0001", "P0002"].includes(rpcError.code)) {
          setConfirmApproveId(null);
          setLocalReload((n) => n + 1);
        }
        return;
      }

      const rejectedIdSet = new Set(data?.auto_rejected_ids || []);
      const rejectedCount = Number(data?.auto_rejected_count || 0);
      const reasonText =
        data?.rejection_reason || buildAutoRejectPreview(booking);
      const decidedAt = new Date().toISOString();

      setBookings((prev) =>
        prev.map((item) => {
          if (item.bookingId === booking.bookingId) {
            return {
              ...item,
              status: "APPROVED",
              rejectionReason: "",
              decidedAt,
              decidedBy: adminId,
            };
          }
          if (rejectedIdSet.has(item.bookingId)) {
            return {
              ...item,
              status: "REJECTED",
              rejectionReason: reasonText,
              decidedAt,
              decidedBy: adminId,
            };
          }
          return item;
        })
      );

      resetActionState();
      onNotify?.({
        type: "success",
        text:
          rejectedCount > 0
            ? `Approved "${booking.purpose}" and auto-rejected ${rejectedCount} overlapping request${
                rejectedCount === 1 ? "" : "s"
              }.`
            : `Approved "${booking.purpose}".`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmReject(booking) {
    if (busyId) return;
    setRowError({ id: null, text: "" });
    setBusyId(booking.bookingId);

    try {
      const { data, error: updateError } = await rejectBooking(
        booking.bookingId,
        rejectReason,
        adminId
      );

      if (updateError) {
        const message = getBookingErrorMessage(updateError);
        setRowError({ id: booking.bookingId, text: message });
        onNotify?.({ type: "error", text: message });

        if (updateError.code === "PGRST116") {
          setRejectingId(null);
          setLocalReload((n) => n + 1);
        }
        return;
      }

      setBookings((prev) =>
        prev.map((item) =>
          item.bookingId === booking.bookingId
            ? { ...item, ...data, requesterName: item.requesterName }
            : item
        )
      );

      resetActionState();
      onNotify?.({
        type: "success",
        text: `Rejected "${booking.purpose}".`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmRevoke(booking) {
    if (busyId) return;
    const cleanReason = revokeReason.trim();
    if (!cleanReason) {
      setRowError({
        id: booking.bookingId,
        text: "Please enter a reason before revoking this booking.",
      });
      return;
    }

    setRowError({ id: null, text: "" });
    setBusyId(booking.bookingId);

    try {
      const { data, error: updateError } = await revokeBooking(
        booking.bookingId,
        cleanReason,
        adminId
      );

      if (updateError) {
        const message = getBookingErrorMessage(updateError);
        setRowError({ id: booking.bookingId, text: message });
        onNotify?.({ type: "error", text: message });

        if (updateError.code === "PGRST116") {
          setRevokingId(null);
          setLocalReload((n) => n + 1);
        }
        return;
      }

      setBookings((prev) =>
        prev.map((item) =>
          item.bookingId === booking.bookingId
            ? { ...item, ...data, requesterName: item.requesterName }
            : item
        )
      );

      resetActionState();
      onNotify?.({
        type: "success",
        text: `Revoked "${booking.purpose}". That slot is open again.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  function renderPendingItem(booking, showVenueHeader = true) {
    const venue = venueMap.get(booking.venueId);
    const directPendingConflicts = pendingBookings.filter(
      (other) =>
        other.bookingId !== booking.bookingId &&
        doBookingsOverlap(booking, other)
    );
    const directApprovedConflict = approvedBookings.find((approved) =>
      doBookingsOverlap(booking, approved)
    );

    const isConfirmingApprove = confirmApproveId === booking.bookingId;
    const isRejecting = rejectingId === booking.bookingId;
    const isBusy = busyId === booking.bookingId;
    const previewReason = buildAutoRejectPreview(booking);
    const itemError = rowError.id === booking.bookingId ? rowError.text : "";

    return (
      <article
        key={booking.bookingId}
        className={`approval-item ${
          directApprovedConflict
            ? "is-blocked"
            : directPendingConflicts.length > 0
            ? "has-conflict"
            : ""
        }`}
      >
        <div className="approval-item-main">
          <div className="approval-item-top">
            <span className="approval-time-badge">
              {formatTime12Hour(booking.startTime)} –{" "}
              {formatTime12Hour(booking.endTime)}
            </span>

            {showVenueHeader ? (
              <span className="approval-meta-inline">
                {venue?.name || "Unknown Venue"} •{" "}
                {formatDateLabel(booking.date)}
              </span>
            ) : null}

            {directApprovedConflict ? (
              <span className="approval-flag approval-flag--danger">
                Conflicts with Approved
              </span>
            ) : directPendingConflicts.length > 0 ? (
              <span className="approval-flag approval-flag--warning">
                Overlaps {directPendingConflicts.length} other{" "}
                {directPendingConflicts.length === 1 ? "request" : "requests"}
              </span>
            ) : null}
          </div>

          <h4 className="approval-purpose">{booking.purpose}</h4>

          <div className="approval-details-row">
            <span className="approval-detail">
              Requested by: <strong>{booking.requesterName}</strong>
            </span>
            {booking.targetClass?.trim() ? (
              <span className="approval-target-tag">
                {booking.targetClass.trim()}
              </span>
            ) : null}
          </div>

          {directApprovedConflict ? (
            <p className="approval-conflict-hint is-danger">
              Already approved for{" "}
              <strong>"{directApprovedConflict.purpose}"</strong> (
              {formatTime12Hour(directApprovedConflict.startTime)} –{" "}
              {formatTime12Hour(directApprovedConflict.endTime)}). Reject this
              request or revoke the approved booking first.
            </p>
          ) : null}

          {itemError ? (
            <p className="approval-row-error" role="alert">
              {itemError}
            </p>
          ) : null}
        </div>

        <div className="approval-item-controls">
          {!isConfirmingApprove && !isRejecting ? (
            <div className="approval-btn-row">
              <button
                type="button"
                className="approval-btn approval-btn--approve"
                disabled={Boolean(busyId) || Boolean(directApprovedConflict)}
                onClick={() => {
                  setRejectingId(null);
                  setRowError({ id: null, text: "" });
                  setConfirmApproveId(booking.bookingId);
                }}
              >
                {directPendingConflicts.length > 0
                  ? `Approve & Reject ${directPendingConflicts.length}`
                  : "Approve"}
              </button>
              <button
                type="button"
                className="approval-btn approval-btn--reject"
                disabled={Boolean(busyId)}
                onClick={() => openRejectBox(booking, directApprovedConflict)}
              >
                Reject
              </button>
            </div>
          ) : null}

          {isConfirmingApprove ? (
            <div className="approval-confirm-box approval-confirm-box--approve">
              <p className="approval-confirm-title">
                {directPendingConflicts.length > 0
                  ? `Approve this request and auto-reject ${directPendingConflicts.length} overlapping request${
                      directPendingConflicts.length === 1 ? "" : "s"
                    }?`
                  : "Confirm approving this booking?"}
              </p>

              {directPendingConflicts.length > 0 ? (
                <p className="approval-preview-reason">
                  <span>Auto-reject reason saved:</span> {previewReason}
                </p>
              ) : null}

              <div className="approval-btn-row">
                <button
                  type="button"
                  className="approval-btn approval-btn--ghost"
                  disabled={isBusy}
                  onClick={() => setConfirmApproveId(null)}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="approval-btn approval-btn--approve"
                  disabled={isBusy}
                  onClick={() => handleConfirmApprove(booking)}
                >
                  {isBusy ? "Approving..." : "Confirm Approval"}
                </button>
              </div>
            </div>
          ) : null}

          {isRejecting ? (
            <div className="approval-confirm-box approval-confirm-box--reject">
              <label
                htmlFor={`reject-reason-${booking.bookingId}`}
                className="approval-confirm-title"
              >
                Rejection reason (shown to requester)
              </label>
              <textarea
                id={`reject-reason-${booking.bookingId}`}
                rows={2}
                className="approval-reason-input"
                placeholder="Optional reason (defaults to: Rejected by Admin.)"
                value={rejectReason}
                disabled={isBusy}
                onChange={(e) => setRejectReason(e.target.value)}
              />
              <div className="approval-btn-row">
                <button
                  type="button"
                  className="approval-btn approval-btn--ghost"
                  disabled={isBusy}
                  onClick={() => {
                    setRejectingId(null);
                    setRejectReason("");
                  }}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="approval-btn approval-btn--danger"
                  disabled={isBusy}
                  onClick={() => handleConfirmReject(booking)}
                >
                  {isBusy ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </article>
    );
  }

  function renderHistoryCard(booking) {
    const venue = venueMap.get(booking.venueId);
    const statusKey = String(booking.status || "PENDING").toLowerCase();
    const statusLabel = statusKey.charAt(0).toUpperCase() + statusKey.slice(1);
    const isRevoking = revokingId === booking.bookingId;
    const isBusy = busyId === booking.bookingId;
    const itemError = rowError.id === booking.bookingId ? rowError.text : "";

    return (
      <article
        key={booking.bookingId}
        className={`approval-history-card is-${statusKey}`}
      >
        <div className="approval-history-top">
          <span className="approval-meta-inline">
            {formatDateLabel(booking.date)}
          </span>
          <span className={`request-status request-status--${statusKey}`}>
            <span className="request-status-dot" aria-hidden="true" />
            {statusLabel}
          </span>
        </div>

        <h3 className="approval-history-venue">
          {venue?.name || "Unknown Venue"}
        </h3>
        <p className="approval-history-sub">{venue?.block || "—"}</p>
        <p className="approval-history-purpose">{booking.purpose}</p>

        <div className="approval-details-row">
          <span className="approval-detail">
            By: <strong>{booking.requesterName}</strong>
          </span>
          {booking.targetClass?.trim() ? (
            <span className="approval-target-tag">
              {booking.targetClass.trim()}
            </span>
          ) : null}
        </div>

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

        <div className="approval-history-bottom">
          <div className="approval-history-time">
            <span>{formatTime12Hour(booking.startTime)}</span>
            <span className="request-time-line" aria-hidden="true" />
            <span>{formatTime12Hour(booking.endTime)}</span>
          </div>

          {statusKey === "approved" ? (
            isRevoking ? (
              <div className="approval-revoke-box">
                <label
                  htmlFor={`revoke-reason-${booking.bookingId}`}
                  className="approval-confirm-title"
                >
                  Revocation reason (required, shown to requester)
                </label>
                <textarea
                  id={`revoke-reason-${booking.bookingId}`}
                  rows={2}
                  className="approval-reason-input is-revoke"
                  placeholder="e.g., Room closed for maintenance"
                  value={revokeReason}
                  disabled={isBusy}
                  onChange={(e) => setRevokeReason(e.target.value)}
                />
                {itemError ? (
                  <p className="approval-row-error" role="alert">
                    {itemError}
                  </p>
                ) : null}
                <div className="approval-btn-row">
                  <button
                    type="button"
                    className="approval-btn approval-btn--ghost"
                    disabled={isBusy}
                    onClick={() => {
                      setRevokingId(null);
                      setRevokeReason("");
                      setRowError({ id: null, text: "" });
                    }}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="approval-btn approval-btn--revoke-solid"
                    disabled={isBusy}
                    onClick={() => handleConfirmRevoke(booking)}
                  >
                    {isBusy ? "Revoking..." : "Confirm Revoke"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="approval-btn approval-btn--revoke-outline"
                disabled={Boolean(busyId)}
                onClick={() => {
                  resetActionState();
                  setRevokingId(booking.bookingId);
                }}
              >
                Revoke Booking
              </button>
            )
          ) : null}
        </div>
      </article>
    );
  }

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
        <p>Loading approval queue...</p>
      </div>
    );
  }

  return (
    <section className="approvals-section" aria-label="Admin approval queue">
      <div
        className="requests-filter-bar"
        role="group"
        aria-label="Filter approvals by status"
      >
        {APPROVAL_FILTERS.map((filter) => {
          const isActive = statusFilter === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              className={`requests-filter-pill ${isActive ? "is-active" : ""}`}
              aria-pressed={isActive}
              onClick={() => handleFilterChange(filter.id)}
            >
              <span>{filter.label}</span>
              <span className="requests-filter-count">
                {statusCounts[filter.id]}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          className="approvals-refresh-btn"
          onClick={() => setLocalReload((n) => n + 1)}
        >
          ↻ Refresh
        </button>
      </div>

      {hasRemoteChanges ? (
        <div className="approvals-remote-banner" role="status">
          <span>New booking updates arrived while you were reviewing.</span>
          <button
            type="button"
            className="inline-link-btn"
            onClick={() => {
              resetActionState();
              setLocalReload((n) => n + 1);
            }}
          >
            Reload queue
          </button>
        </div>
      ) : null}

      {statusFilter === "PENDING" ? (
        pendingBookings.length === 0 ? (
          <div className="empty-state-card">
            <p>All caught up—no pending requests waiting for review.</p>
          </div>
        ) : (
          <div className="approvals-groups-stack">
            {conflictGroups.length > 0 ? (
              <div className="approvals-block">
                <div className="approvals-block-header">
                  <h2>Overlapping Requests ({conflictGroups.length})</h2>
                  <p>
                    Choose one request to approve per slot—direct overlapping
                    pending requests are auto-rejected with a saved reason.
                  </p>
                </div>

                {conflictGroups.map((group) => {
                  const venue = venueMap.get(group.venueId);
                  return (
                    <div key={group.key} className="conflict-group-card">
                      <div className="conflict-group-header">
                        <div className="conflict-group-title-row">
                          <span className="conflict-dot" aria-hidden="true" />
                          <h3>{venue?.name || "Unknown Venue"}</h3>
                          <span className="conflict-group-meta">
                            {venue?.block || "—"} • {formatDateLabel(group.date)}{" "}
                            • {formatTime12Hour(group.minStart)} –{" "}
                            {formatTime12Hour(group.maxEnd)}
                          </span>
                        </div>
                        <span className="conflict-count-pill">
                          {group.items.length} pending
                          {group.approvedConflicts.length > 0
                            ? ` • ${group.approvedConflicts.length} approved`
                            : ""}
                        </span>
                      </div>

                      {group.approvedConflicts.length > 0 ? (
                        <div className="conflict-approved-banner">
                          <span>Already approved in this window:</span>{" "}
                          {group.approvedConflicts.map((a) => (
                            <strong key={a.bookingId}>
                              "{a.purpose}" ({formatTime12Hour(a.startTime)} –{" "}
                              {formatTime12Hour(a.endTime)})
                            </strong>
                          ))}
                        </div>
                      ) : null}

                      <div className="conflict-group-items">
                        {group.items.map((item) =>
                          renderPendingItem(item, false)
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {standalone.length > 0 ? (
              <div className="approvals-block">
                <div className="approvals-block-header">
                  <h2>Clear Pending Requests ({standalone.length})</h2>
                  <p>No overlap with any other pending or approved booking.</p>
                </div>

                <div className="approvals-standalone-list">
                  {standalone.map((item) => renderPendingItem(item, true))}
                </div>
              </div>
            ) : null}
          </div>
        )
      ) : filteredHistory.length === 0 ? (
        <div className="empty-state-card">
          <p>No {statusFilter.toLowerCase()} bookings found.</p>
        </div>
      ) : (
        <div className="requests-grid">
          {filteredHistory.map((booking) => renderHistoryCard(booking))}
        </div>
      )}
    </section>
  );
}

export default ApprovalsPanel;
