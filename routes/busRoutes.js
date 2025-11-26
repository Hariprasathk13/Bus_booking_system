import express from 'express';
import { db } from '../config/db.js';
// import { redisClient } from '../config/redis.js';
import { auth, isAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Get buses (with Redis cache)
router.get('/', async (req, res) => {
  const { source, destination } = req.query;
//   const cacheKey = `buses:${source}:${destination}`;

//   const cached = await redisClient.get(cacheKey);
//   if (cached) return res.json(JSON.parse(cached));

  const [rows] = await db.execute(
    'SELECT * FROM buses WHERE source=? AND destination=?',
    [source, destination]
  );

//   await redisClient.setEx(cacheKey, 300, JSON.stringify(rows));
  res.json(rows);
});

// Add bus (admin only)
router.post('/add', auth, isAdmin, async (req, res) => {
  const { name, source, destination, departure_time, total_seats, base_fare } = req.body;
  await db.execute(
    'INSERT INTO buses (name, source, destination,total_seats, base_fare) VALUES (?, ?, ?, ?, ?)',
    [name, source, destination, departure_time, total_seats, total_seats, base_fare]
  );
  res.json({ message: 'Bus added successfully' });
});

export default router;
