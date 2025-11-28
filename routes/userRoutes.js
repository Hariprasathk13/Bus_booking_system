import express from "express";
import { db } from "../config/db.js";
import { auth } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/mybookings", auth, async (req, res) => {
  try {
    const userId = req.user.id;

    // 1️⃣ Fetch all bookings for the user
    const [bookings] = await db.query(
      `SELECT 
         bk.id AS booking_id,
         bk.total_fare,
         bk.seats_booked,
         bk.booking_time,
         t.id AS trip_id,
         t.departure_time,
         b.name AS bus_name,
         b.source,
         b.destination
       FROM bookings bk
       JOIN trips t ON bk.trip_id = t.id
       JOIN buses b ON t.bus_id = b.id
       WHERE bk.user_id = ?
       ORDER BY bk.booking_time DESC`,
      [userId]
    );

    // 2️⃣ For each booking, get its seat numbers
    for (const booking of bookings) {
      const [seats] = await db.query(
        "SELECT seat_number FROM trip_seats WHERE booking_id = ?",
        [booking.booking_id]
      );
      booking.seats = seats.map((s) => s.seat_number);
    }

    res.json(bookings);
  } catch (err) {
    console.error("Error fetching user bookings:", err);
    res.status(500).json({ message: "Server error fetching bookings" });
  }
});



router.get("/me", auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, name, email, role FROM users WHERE id = ?",
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error("Error fetching user info:", err);
    res.status(500).json({ message: "Server error fetching user info" });
  }
});




export default router;
