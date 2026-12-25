import { formatLocalDate } from "../utils/slotUtils";

function getDateOffset(daysFromToday = 0) {
  const now = new Date();
  return formatLocalDate(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday)
  );
}

const today = getDateOffset(0);
const tomorrow = getDateOffset(1);
const inTwoDays = getDateOffset(2);

export const mockBooking = [
  // Today — Room 301 (venueId: 1)
  {
    bookingId: "mock-b1",
    venueId: 1,
    date: today,
    startTime: "11:00",
    endTime: "12:00",
    purpose: "DSA Extra Lecture",
    targetClass: "3rd Year CSE - A",
    status: "APPROVED",
  },
  {
    bookingId: "mock-b2",
    venueId: 1,
    date: today,
    startTime: "14:00",
    endTime: "15:00",
    purpose: "Coding Club Meetup",
    targetClass: "CSE Coding Club",
    status: "PENDING",
  },
  {
    bookingId: "mock-b3",
    venueId: 1,
    date: today,
    startTime: "15:00",
    endTime: "16:00",
    purpose: "Cancelled Quiz Prep",
    targetClass: "2nd Year CSE - B",
    status: "REJECTED",
  },

  // Today — AI & ML Lab (venueId: 2)
  {
    bookingId: "mock-b4",
    venueId: 2,
    date: today,
    startTime: "12:00",
    endTime: "14:00",
    purpose: "Model Training Practical",
    targetClass: "3rd Year AI & ML",
    status: "APPROVED",
  },
  {
    bookingId: "mock-b5",
    venueId: 2,
    date: today,
    startTime: "16:00",
    endTime: "17:00",
    purpose: "Hackathon Team Sync",
    targetClass: "AI Club",
    status: "PENDING",
  },

  // Today — Networks Lab (venueId: 5) — partial mid-hour overlap test
  {
    bookingId: "mock-b6",
    venueId: 5,
    date: today,
    startTime: "13:30",
    endTime: "14:30",
    purpose: "Packet Tracer Assessment",
    targetClass: "3rd Year CSE - B",
    status: "APPROVED",
  },

  // Tomorrow — Room 301 (venueId: 1)
  {
    bookingId: "mock-b7",
    venueId: 1,
    date: tomorrow,
    startTime: "09:00",
    endTime: "10:00",
    purpose: "Operating Systems Seminar",
    targetClass: "3rd Year CSE - A",
    status: "APPROVED",
  },
  {
    bookingId: "mock-b8",
    venueId: 1,
    date: tomorrow,
    startTime: "10:00",
    endTime: "11:00",
    purpose: "Placement Mock Interview",
    targetClass: "Final Year CSE",
    status: "PENDING",
  },
  {
    bookingId: "mock-b9",
    venueId: 1,
    date: tomorrow,
    startTime: "16:00",
    endTime: "17:00",
    purpose: "Department Briefing",
    targetClass: "",
    status: "PENDING",
  },

  // Tomorrow — AI & ML Lab (venueId: 2) — crosses Morning/Afternoon boundary
  {
    bookingId: "mock-b10",
    venueId: 2,
    date: tomorrow,
    startTime: "11:00",
    endTime: "13:00",
    purpose: "Deep Learning Workshop",
    targetClass: "3rd Year CSE & AI",
    status: "APPROVED",
  },

  // 2 days out — Networks Lab (venueId: 5)
  {
    bookingId: "mock-b11",
    venueId: 5,
    date: inTwoDays,
    startTime: "09:00",
    endTime: "11:00",
    purpose: "Cloud Lab Demo",
    targetClass: "3rd Year IT",
    status: "PENDING",
  },
];
