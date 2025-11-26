import express from "express";
import { db } from "../config/db.js";
const router = express.Router();

// Get all seats for a specific trip
router.get('/',async (req,res) => {
  res.send('hi')
})
router.get("/:tripId", async (req, res) => {
  const { tripId } = req.params;

  try {
    const [seats] = await db.query(
      "SELECT seat_number, is_booked FROM trip_seats WHERE trip_id = ? ORDER BY seat_number",
      [tripId]
    );

    if (seats.length === 0)
      return res.status(404).json({ message: "No seats found for this trip" });

    res.json(seats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching seats" });
  }
});

export default router;
