const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export const TIME_SLOT_GROUPS = [
  {
    label: "Morning",
    slots: [
      { id: "08:00", label: "8-9 am", startTime: "08:00", endTime: "09:00" },
      { id: "09:00", label: "9-10 am", startTime: "09:00", endTime: "10:00" },
      { id: "10:00", label: "10-11 am", startTime: "10:00", endTime: "11:00" },
      { id: "11:00", label: "11 am-12 pm", startTime: "11:00", endTime: "12:00" },
    ],
  },
  {
    label: "Afternoon",
    slots: [
      { id: "12:00", label: "12-1 pm", startTime: "12:00", endTime: "13:00" },
      { id: "13:00", label: "1-2 pm", startTime: "13:00", endTime: "14:00" },
      { id: "14:00", label: "2-3 pm", startTime: "14:00", endTime: "15:00" },
      { id: "15:00", label: "3-4 pm", startTime: "15:00", endTime: "16:00" },
    ],
  },
  {
    label: "Evening",
    slots: [
      { id: "16:00", label: "4-5 pm", startTime: "16:00", endTime: "17:00" },
      { id: "17:00", label: "5-6 pm", startTime: "17:00", endTime: "18:00" },
      { id: "18:00", label: "6-7 pm", startTime: "18:00", endTime: "19:00" },
      { id: "19:00", label: "7-8 pm", startTime: "19:00", endTime: "20:00" },
    ],
  },
];

// Local YYYY-MM-DD (avoids UTC date drift from toISOString())
export function formatLocalDate(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Local HH:MM for disabling past slots on Today
export function getCurrentLocalTime() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

// Dynamic date strip items starting from today
export function getUpcomingDays(count = 7) {
  const today = new Date();

  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const dateStr = formatLocalDate(d);

    let label;
    if (i === 0) {
      label = "Today";
    } else if (i === 1) {
      label = "Tomorrow";
    } else {
      label = `${WEEKDAYS[d.getDay()]}, ${d.getDate()}`;
    }

    return { key: dateStr, label, dateStr };
  });
}

// Converts "13:00" -> "01:00 PM" for the BookingForm summary panel
export function formatTime12Hour(timeStr) {
  if (!timeStr) return "";
  const [rawHour, minutes] = timeStr.split(":").map(Number);
  const period = rawHour >= 12 ? "PM" : "AM";
  const hour12 = rawHour % 12 || 12;
  return `${String(hour12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
}

// Formats "2026-12-26" -> "Sat, Dec 26" in local time (safe for Custom dates)
export function formatDateLabel(dateStr) {
  if (!dateStr) return "";
  const [year, month, day] = dateStr.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${day}`;
}
