import express from "express";
import { db } from "../config/db.js";
import { auth, isAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();


router.post("/buses", auth, isAdmin, async (req, res) => {
  const { name, source, destination, total_seats, base_fare } = req.body;

  if (!name || !source || !destination || !total_seats || !base_fare) {
    return res.status(400).json({ message: "All fields are required" });
  }

  try {
    await db.query(
      "INSERT INTO buses (name, source, destination, total_seats, base_fare) VALUES (?, ?, ?, ?, ?)",
      [name, source, destination, total_seats, base_fare]
    );

    res.json({ message: "Bus added successfully" });
  } catch (err) {
    console.error("Error adding bus:", err);
    res.status(500).json({ message: "Server error adding bus" });
  }
});


router.post("/trips", auth, isAdmin, async (req, res) => {
    const { bus_id, departure_time } = req.body;
  
    if (!bus_id || !departure_time) {
      return res.status(400).json({ message: "bus_id and departure_time required" });
    }
  
    try {
      // Check that departure_time is future
      const depTime = new Date(departure_time);
      if (depTime <= new Date()) {
        return res.status(400).json({ message: "Departure time must be in the future" });
      }
  
      // Get bus info
      const [[bus]] = await db.query("SELECT * FROM buses WHERE id = ?", [bus_id]);
      if (!bus) return res.status(404).json({ message: "Bus not found" });
  
      // Insert trip record
      const [result] = await db.query(
        "INSERT INTO trips (bus_id, departure_time, available_seats, dynamic_fare) VALUES (?, ?, ?, ?)",
        [bus_id, departure_time, bus.total_seats, bus.base_fare]
      );
      const tripId = result.insertId;
  
      // Generate trip_seats records
      const seatInserts = [];
      for (let i = 1; i <= bus.total_seats; i++) {
        const seatNumber = `S${i}`;
        seatInserts.push([tripId, seatNumber, false, null]);
      }
      await db.query(
        "INSERT INTO trip_seats (trip_id, seat_number, is_booked, booking_id) VALUES ?",
        [seatInserts]
      );
  
      res.json({ message: "Trip created successfully", trip_id: tripId });
    } catch (err) {
      console.error("Error creating trip:", err);
      res.status(500).json({ message: "Server error creating trip" });
    }
  });
  


router.get("/trips/:tripId/bookings", auth, isAdmin, async (req, res) => {
    const { tripId } = req.params;
  
    try {
      const [[trip]] = await db.query(
        `SELECT t.id, b.name AS bus_name, t.departure_time, t.available_seats, b.total_seats
         FROM trips t
         JOIN buses b ON t.bus_id = b.id
         WHERE t.id = ?`,
        [tripId]
      );
  
      if (!trip) return res.status(404).json({ message: "Trip not found" });
  
      const [seats] = await db.query(
        `SELECT seat_number, is_booked, booking_id
         FROM trip_seats
         WHERE trip_id = ?
         ORDER BY seat_number`,
        [tripId]
      );
  
      const [bookings] = await db.query(
        `SELECT bk.id AS booking_id, u.name AS user_name, bk.seats_booked, bk.total_fare, bk.booking_time
         FROM bookings bk
         JOIN users u ON bk.user_id = u.id
         WHERE bk.trip_id = ?`,
        [tripId]
      );
  
      const totalRevenue = bookings.reduce((sum, b) => sum + b.total_fare, 0);
  
      res.json({
        trip,
        seats,
        bookings,
        summary: {
          bookedSeats: trip.total_seats - trip.available_seats,
          totalSeats: trip.total_seats,
          totalRevenue,
        },
      });
    } catch (err) {
      console.error("Error fetching trip booking status:", err);
      res.status(500).json({ message: "Server error fetching booking status" });
    }
  });
  
