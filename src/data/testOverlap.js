import { mockBooking }from "./mockBooking.js";
import { checkSlotOverlap } from"../utils/timeUtils.js"

console.log(checkSlotOverlap({
        venueId: 2,
        date: "2026-12-24",
        startTime: "14:00",
        endTime:"16:00",
    },mockBooking));