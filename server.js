import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';


import  authRoutes  from "./routes/authRoutes.js";
import  bookingRoutes  from "./routes/bookingRoutes.js";
import  busRoutes  from "./routes/busRoutes.js";
import tripRoutes from "./routes/tripRoutes.js";
import seatRoutes from "./routes/seatsRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";


dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/buses', busRoutes);
app.use('/api/trips',tripRoutes);
app.use('/api/seats',seatRoutes);
app.use('/api/user',userRoutes);
app.use('/api/bookings', bookingRoutes);
app.use("/api/admin", adminRoutes);


app.get('/', (req, res) => res.send('🚍 Bus Booking API running...'));

app.listen(process.env.PORT, () =>
  console.log(`✅ Server running on port ${process.env.PORT}`)
);
