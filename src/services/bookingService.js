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
    date: row.booking_date,
    // Postgres returns "HH:MM:SS"; slice to "HH:MM" to match slotUtils & <input type="time">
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
  if (error.code === "42501") {
    return "Permission denied by database grants or RLS policies.";
  }
  if (error.code === "23514") {
    return "Invalid booking details (check purpose and time range).";
  }
  // Inside getBookingErrorMessage(error):
  if (error.code === "PGRST116") {
    return "This request was already updated and can no longer be cancelled.";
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

export async function fetchBookingsByDate(date) {
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("booking_date", date)
    .order("start_time", { ascending: true });

  if (error) return { data: null, error };
  return { data: data.map(mapBooking), error: null };
}

export async function fetchAllBookings() {
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .order("booking_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (error) return { data: null, error };
  return { data: data.map(mapBooking), error: null };
}

export async function createBooking(draft) {
  const payload = {
    venue_id: draft.venueId,
    booking_date: draft.date,
    start_time: draft.startTime,
    end_time: draft.endTime,
    purpose: draft.purpose,
    target_class: draft.targetClass || null,
    status: "PENDING",
  };

  // Omit id so PostgreSQL generates the UUID via gen_random_uuid()
  const { data, error } = await supabase
    .from("bookings")
    .insert(payload)
    .select()
    .single();

  if (error) return { data: null, error };
  return { data: mapBooking(data), error: null };
}


// Add to the bottom of src/services/bookingService.js:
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
