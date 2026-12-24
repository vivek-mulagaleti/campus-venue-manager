import React, { useState } from "react";
import { mockVenues } from "../data/mockVenues";
import VenueCard from "../components/VenueCard";
import BookingForm from "../components/BookingForm";
import "../components/styles/RequesterDashboard.css";
import { mockBooking } from "../data/mockBooking";
import RequestCard from "../components/RequestCard";

function RequesterDashboard() {
  const [totalVenues, setTotalVenues] = useState(mockVenues);
  const [selectedType, setSelectedType] = useState("ALL");
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [bookings, setBookings] = useState(mockBooking);
  const [mode, setMode] = useState("VENUES");

  function onRequest(venue) {
    setSelectedVenue(venue);
  }

  function onSubmitBooking(data) {
    setBookings((prev) => [...prev, data]);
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
        <button onClick={() => {setSelectedType("ALL")
          setMode("VENUES")
        }} className="filter-btn">
          All
        </button>
        <button
          onClick={() => {setSelectedType("AUDITORIUM")
            setMode("VENUES")
          }}
          className="filter-btn"
        >
          AUDITORIUM
        </button>
        <button
          onClick={() => {setSelectedType("CLASSROOM")
            setMode("VENUES")
          }}
          className="filter-btn"
        >
          CLASSROOM
        </button>

        <button onClick={() => {setSelectedType("LAB")
          setMode("VENUES")
        }} className="filter-btn">
          LAB
        </button>

        <button className="filter-btn" onClick={() => setMode("REQUESTS")}>
          My Submitted Requests
        </button>
      </div>
    { mode === "VENUES" ? (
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
      </div>
      ) : null
    }
      {mode === "REQUESTS" ? (
        <div className="my-submitted-request-container availableVenues-container">
          {bookings.length ? (
            bookings.map((booking) => (
              <RequestCard key={booking.bookingId} booking={booking} totalVenues={totalVenues}/>
            ))
          ) : (
            <div className="not-found">
              <p>No Venues Requested</p>
            </div>
          )}
        </div>
      ) : null}

      {selectedVenue ? (
        <BookingForm
          key={selectedVenue.id}
          venue={selectedVenue}
          existingBookings={bookings}
          onSubmitBooking={onSubmitBooking}
          onCancel={() => setSelectedVenue(null)}
        />
      ) : null}
    </div>
  );
}

export default RequesterDashboard;
