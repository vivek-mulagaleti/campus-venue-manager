import React, { useState } from "react";
import { mockVenues } from "../data/mockVenues";
import VenueCard from "../components/VenueCard";
import BookingForm from "../components/BookingForm";
import "../components/styles/RequesterDashboard.css";
import { mockBooking } from "../data/mockBooking";

function RequesterDashboard() {
  const [totalVenues, setTotalVenues] = useState(mockVenues);
  const [selectedType, setSelectedType] = useState("ALL");
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [bookings, setBookings] = useState(mockBooking);

  function onRequest(venue) {
    setSelectedVenue(venue);
  }

  function onSubmitBooking(data) {
    data.status="PENDING"
    setBookings([...bookings, data]);
    setSelectedVenue(null);
  }

  const availableVenues =
    selectedType === "ALL"
      ? totalVenues.filter((venue) => {
          return venue.isLocked != true;
        })
      : totalVenues.filter((venue) => {
          return venue.isLocked != true && venue.type === selectedType;
        });

  return (
    <div>
      <div className="filter-container">
        <button onClick={() => setSelectedType("ALL")} className="filter-btn">
          All
        </button>
        <button
          onClick={() => setSelectedType("AUDITORIUM")}
          className="filter-btn"
        >
          AUDITORIUM
        </button>
        <button
          onClick={() => setSelectedType("CLASSROOM")}
          className="filter-btn"
        >
          CLASSROOM
        </button>

        <button onClick={() => setSelectedType("LAB")} className="filter-btn">
          LAB
        </button>
      </div>

      <div className="availableVenues-container">
        {availableVenues.length ? (
          availableVenues.map((venue) => (
            <VenueCard key={venue.id} venue={venue} onRequest={onRequest} />
          ))
        ) : (
          <div className="not-found">
            <p>Venues Not Found</p>
          </div>
        )}

        {selectedVenue ? (
          <BookingForm
            venue={selectedVenue}
            existingBookings={bookings}
            onSubmitBooking={onSubmitBooking}
            onCancel={() => setSelectedVenue(null)}
          />
        ) : null}
      </div>
    </div>
  );
}

export default RequesterDashboard;
