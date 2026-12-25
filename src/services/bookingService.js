import { supabase } from "../lib/supabaseClient";

function mapVenue(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    capacity: row.capacity,
    block: row.block,
    isLocked: Boolean(row.is_locked),
  };
}

function mapBooking(row) {
  return {
    bookingId: row.id,
    venueId: row.venue_id,
    createdBy: row.created_by ?? null,
    date: row.booking_date,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    purpose: row.purpose,
    targetClass: row.target_class ?? "",
    status: row.status,
    rejectionReason: row.rejection_reason ?? "",
    decidedAt: row.decided_at ?? null,
    decidedBy: row.decided_by ?? null,
  };
}

function mapAvailabilitySlot(row) {
  return {
    bookingId: row.id,
    venueId: row.venue_id,
    date: row.booking_date,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    status: row.status,
  };
}

function mapScheduleEntry(row) {
  return {
    bookingId: row.id,
    venueId: row.venue_id,
    date: row.booking_date,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    purpose: row.purpose,
    targetClass: row.target_class ?? "",
    status: row.status,
  };
}

export function getBookingErrorMessage(error) {
  if (!error) return "Something went wrong. Please try again.";
  if (error.code === "23P01") {
    return "This time slot conflicts with an already approved booking.";
  }
  if (error.code === "23505") {
    return "A venue with this name already exists.";
  }
  if (error.code === "42501") {
    return "You do not have permission to perform this action.";
  }
  if (error.code === "23514") {
    return "Invalid booking details (check purpose and time range).";
  }
  if (error.code === "PGRST116") {
    return "This request was already updated and can no longer be modified.";
  }
  if (error.code === "P0002") {
    return "This booking request could not be found.";
  }
  if (error.code === "P0001") {
    return (
      error.message ||
      "This action is not allowed for the current booking state."
    );
  }
  return error.message || "Could not complete the request.";
}

export async function fetchVenues() {
  const { data, error } = await supabase
    .from("venues")
    .select("*")
    .order("id", { ascending: true });

  if (error) return { data: null, error };
  return { data: data.map(mapVenue), error: null };
}

export async function updateVenueLock(venueId, isLocked) {
  const { data, error } = await supabase
    .from("venues")
    .update({ is_locked: Boolean(isLocked) })
    .eq("id", venueId)
    .select()
    .single();

  if (error) return { data: null, error };
  return { data: mapVenue(data), error: null };
}

export async function createVenue({ name, type, block, capacity }) {
  const payload = {
    name: name.trim(),
    type,
    block: block.trim(),
    capacity: Number(capacity),
    is_locked: false,
  };

  const { data, error } = await supabase
    .from("venues")
    .insert(payload)
    .select()
    .single();

  if (error) return { data: null, error };
  return { data: mapVenue(data), error: null };
}

// Privacy-safe slot grid read (no purpose, target_class, or user IDs)
export async function fetchSlotAvailability(date) {
  const { data, error } = await supabase.rpc("get_slot_availability", {
    target_date: date,
  });

  if (error) return { data: null, error };
  return { data: (data || []).map(mapAvailabilitySlot), error: null };
}

// Privacy-safe public schedule read (today's APPROVED events only)
export async function fetchCampusSchedule(date) {
  const { data, error } = await supabase.rpc("get_campus_schedule", {
    target_date: date,
  });

  if (error) return { data: null, error };
  return { data: (data || []).map(mapScheduleEntry), error: null };
}

export async function fetchMyBookings(userId) {
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("created_by", userId)
    .order("booking_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (error) return { data: null, error };
  return { data: data.map(mapBooking), error: null };
}

// Admin-only read (enforced by users_read_own_or_admin_bookings RLS)
export async function fetchAllBookings() {
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .order("booking_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (error) return { data: null, error };
  return { data: data.map(mapBooking), error: null };
}

export async function fetchAdminApprovalsData() {
  const [bookingsRes, profilesRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .order("booking_date", { ascending: true })
      .order("start_time", { ascending: true }),
    supabase.from("profiles").select("id, full_name, role"),
  ]);

  if (bookingsRes.error) return { data: null, error: bookingsRes.error };
  if (profilesRes.error) return { data: null, error: profilesRes.error };

  const profileMap = new Map(
    (profilesRes.data || []).map((p) => [p.id, p.full_name || "Campus User"])
  );

  const enriched = (bookingsRes.data || []).map((row) => ({
    ...mapBooking(row),
    requesterName: row.created_by
      ? profileMap.get(row.created_by) || "Unknown User"
      : "Seeded / Unassigned",
  }));

  return { data: enriched, error: null };
}

export async function createBooking(draft, userId) {
  const payload = {
    venue_id: draft.venueId,
    booking_date: draft.date,
    start_time: draft.startTime,
    end_time: draft.endTime,
    purpose: draft.purpose,
    target_class: draft.targetClass || null,
    status: "PENDING",
    created_by: userId,
  };

  const { data, error } = await supabase
    .from("bookings")
    .insert(payload)
    .select()
    .single();

  if (error) return { data: null, error };
  return { data: mapBooking(data), error: null };
}

export async function cancelBooking(bookingId) {
  const { data, error } = await supabase
    .from("bookings")
    .update({ status: "CANCELLED" })
    .eq("id", bookingId)
    .eq("status", "PENDING")
    .select()
    .single();

  if (error) return { data: null, error };
  return { data: mapBooking(data), error: null };
}

export async function approveBookingWithConflicts(bookingId) {
  const { data, error } = await supabase.rpc(
    "approve_booking_and_reject_conflicts",
    { target_booking_id: bookingId }
  );

  if (error) return { data: null, error };
  return { data, error: null };
}

export async function rejectBooking(bookingId, reason, adminId) {
  const cleanReason = String(reason ?? "").trim() || "Rejected by Admin.";

  const { data, error } = await supabase
    .from("bookings")
    .update({
      status: "REJECTED",
      rejection_reason: cleanReason,
      decided_at: new Date().toISOString(),
      decided_by: adminId,
    })
    .eq("id", bookingId)
    .eq("status", "PENDING")
    .select()
    .single();

  if (error) return { data: null, error };
  return { data: mapBooking(data), error: null };
}

export async function revokeBooking(bookingId, reason, adminId) {
  const cleanReason = String(reason ?? "").trim();
  if (!cleanReason) {
    return {
      data: null,
      error: {
        code: "P0001",
        message: "Please provide a reason before revoking an approved booking.",
      },
    };
  }

  const { data, error } = await supabase
    .from("bookings")
    .update({
      status: "REVOKED",
      rejection_reason: cleanReason,
      decided_at: new Date().toISOString(),
      decided_by: adminId,
    })
    .eq("id", bookingId)
    .eq("status", "APPROVED")
    .select()
    .single();

  if (error) return { data: null, error };
  return { data: mapBooking(data), error: null };
}

// Note: postgres_changes respects SELECT RLS (Admins receive all rows;
// Requesters receive changes on their own rows)
export function subscribeToBookings(onChange) {
  const topic = `bookings-live-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  const channel = supabase
    .channel(topic)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "bookings" },
      (payload) => {
        onChange?.(payload);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
