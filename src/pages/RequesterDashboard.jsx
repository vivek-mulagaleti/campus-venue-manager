import React, { useState } from "react";
import { mockVenues } from "../data/mockVenues";
import VenueCard from "../components/VenueCard";
import "../components/styles/RequesterDashboard.css";

function RequesterDashboard() {
  const [totalVenues, setTotalVenues] = useState(mockVenues);
  const [selectedType, setSelectedType] = useState("ALL");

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
            <VenueCard key={venue.id} venue={venue} />
          ))
        ) : (
          <div className="not-found">
            <p>Venues Not Found</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default RequesterDashboard;
