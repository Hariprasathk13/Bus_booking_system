import express from "express";
import { db } from "../config/db.js";
import { auth } from "../middleware/authMiddleware.js";

const router = express.Router();


router.post("/:tripId/book", auth, async (req, res) => {
  const { tripId } = req.params;
  const { selectedSeats } = req.body;
  const userId = req.user.id;

  if (!selectedSeats || selectedSeats.length === 0) {
    return res.status(400).json({ message: "No seats selected" });
  }

  // ✅ Get dedicated connection for transaction
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // 1️⃣ Verify seat availability
    const [available] = await connection.query(
      "SELECT * FROM trip_seats WHERE trip_id = ? AND seat_number IN (?) AND is_booked = FALSE",
      [tripId, selectedSeats]
    );

    const availableSeatNumbers = available.map((s) => s.seat_number);
    const unavailableSeats = selectedSeats.filter(
      (s) => !availableSeatNumbers.includes(s)
    );
    
    if (unavailableSeats.length > 0) {
      throw new Error(
        `The following seats are already booked}`
      );
    }

    // 2️⃣ Get fare info
    const [[trip]] = await connection.query(
      "SELECT dynamic_fare, available_seats FROM trips WHERE id = ?",
      [tripId]
    );
    if (!trip) throw new Error("Trip not found");

    const totalFare = trip.dynamic_fare * selectedSeats.length;

    // 3️⃣ Create booking record linked to user
    const [booking] = await connection.query(
      "INSERT INTO bookings (user_id, trip_id, seats_booked, total_fare) VALUES (?, ?, ?, ?)",
      [userId, tripId, selectedSeats.length, totalFare]
    );
    const bookingId = booking.insertId;

    // 4️⃣ Mark seats as booked
    await connection.query(
      "UPDATE trip_seats SET is_booked = TRUE, booking_id = ? WHERE trip_id = ? AND seat_number IN (?)",
      [bookingId, tripId, selectedSeats]
    );

    // 5️⃣ Update available seats
    await connection.query(
      "UPDATE trips SET available_seats = available_seats - ? WHERE id = ?",
      [selectedSeats.length, tripId]
    );

    await connection.commit();

    // 6️⃣ Return confirmation (with optional user info)
    res.json({
      message: "Booking successful",
      bookingId,
      userId,
      seats: selectedSeats,
      totalFare,
    });
  } catch (err) {
    await connection.rollback();
    console.error("Booking error:", err.message);
    res.status(400).json({ message: err.message });
  } finally {
    connection.release(); // ✅ always release connection
  }
});



export default router;
