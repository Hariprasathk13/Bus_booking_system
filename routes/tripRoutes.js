import express from "express";
import { db } from "../config/db.js";
import { auth, isAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();


router.get("/search", async (req, res) => {
  const { source, destination, date } = req.query;

  if (!source || !destination || !date) {
    return res.status(400).json({ message: "source, destination, and date are required" });
  }

  try {
    // const cacheKey = `trips:${source}:${destination}:${date}`;
    // const cached = await redisClient.get(cacheKey);
    // if (cached) {
    //   console.log("🟢 Cache hit for trips search");
    //   return res.json(JSON.parse(cached));
    // }

    // Query trips that match city pair and date
    const [trips] = await db.query(
      `
      SELECT 
        t.id AS trip_id,
        b.name AS bus_name,
        b.source,
        b.destination,
        t.departure_time,
        t.available_seats,
        t.dynamic_fare
      FROM trips t
      JOIN buses b ON t.bus_id = b.id
      WHERE b.source = ? 
        AND b.destination = ? 
        AND DATE(t.departure_time) = ?
      ORDER BY t.departure_time ASC
      `,
      [source, destination, date]
    );

    if (trips.length === 0) {
      return res.status(404).json({ message: "No trips found for given route and date" });
    }

    // Cache for 5 minutes (optional)
    // await redisClient.setEx(cacheKey, 300, JSON.stringify(trips));

    res.json(trips);
  } catch (err) {
    console.error("Error searching trips:", err);
    res.status(500).json({ message: "Server error searching trips" });
  }
});



router.post("/create", auth, isAdmin, async (req, res) => {
  const { bus_id, departure_time } = req.body;

  try {
    // 1️⃣ Fetch bus info
    const [busRows] = await db.query(
      "SELECT total_seats, base_fare FROM buses WHERE id = ?",
      [bus_id]
    );
    const bus = busRows[0];
    if (!bus) return res.status(404).json({ message: "Bus not found" });

    // 2️⃣ Create trip
    const [tripResult] = await db.query(
      "INSERT INTO trips (bus_id, departure_time, available_seats, dynamic_fare) VALUES (?, ?, ?, ?)",
      [bus_id, departure_time, bus.total_seats, bus.base_fare]
    );

    const tripId = tripResult.insertId;

    // 3️⃣ Generate seats
    const seatRows = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
    const seatData = [];

    for (let i = 0; i < bus.total_seats; i++) {
      const row = seatRows[Math.floor(i / 4)];
      const number = (i % 4) + 1;
      seatData.push([tripId, `${row}${number}`]);
    }

    await db.query("INSERT INTO trip_seats (trip_id, seat_number) VALUES ?", [
      seatData,
    ]);

    res.status(201).json({
      message: "Trip created successfully",
      trip_id: tripId,
      total_seats: seatData.length,
    });
  } catch (err) {
    console.error("Error creating trip:", err);
    res.status(500).json({ message: "Server error while creating trip" });
  }
});




router.get("/:tripId/fare", async (req, res) => {
  const { tripId } = req.params;

  try {
    // 1️⃣ Get upcoming trip + bus info
    const [rows] = await db.query(
      `SELECT 
        t.id AS trip_id,
        t.dynamic_fare,
        t.available_seats,
        b.name AS bus_name,
        b.source,
        b.destination,
        b.total_seats,
        b.base_fare,
        t.departure_time
       FROM trips t
       JOIN buses b ON t.bus_id = b.id
       WHERE t.id = ? AND t.departure_time > NOW()`,
      [tripId]
    );
  
    if (rows.length === 0)
      return res.status(404).json({ message: "Trip not found or already departed" });
  
    const trip = rows[0];
  
    // 2️⃣ Recalculate dynamic fare in real time
    const totalSeats = trip.total_seats;
    const available = trip.available_seats;
    const baseFare = trip.base_fare;
  
    const occupancyRate = (totalSeats - available) / totalSeats;
  
    const departureTime = new Date(trip.departure_time);
    const hoursToDeparture = Math.max(
      (departureTime - new Date()) / 3600000, // milliseconds → hours
      1
    );
  
    // Time-based effect: closer = higher price
    const timeFactor = 1 / hoursToDeparture; 
  
    // Example dynamic fare formula: 
    // base fare + 50% occupancy effect + 20% time factor
    const dynamicFare = Number(
      (baseFare * (1 + occupancyRate * 0.5 + timeFactor * 0.2)).toFixed(2)
    );
  
    // 3️⃣ Return result
    res.json({
      trip_id: trip.trip_id,
      bus_name: trip.bus_name,
      source: trip.source,
      destination: trip.destination,
      departure_time: trip.departure_time,
      available_seats: available,
      base_fare: baseFare,
      dynamic_fare: dynamicFare,
      fare_formula: {
        occupancy_rate: Number(occupancyRate.toFixed(2)),
        time_factor: Number(timeFactor.toFixed(2)),
      },
    });
  } catch (err) {
    console.error("Error fetching trip info:", err);
    res.status(500).json({ message: "Server error fetching trip details" });
  }
});







export default router;
