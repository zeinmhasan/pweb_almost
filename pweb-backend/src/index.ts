// src/index.ts
import express, { Request, Response, NextFunction } from "express";
import dotenv from "dotenv";
import cors from "cors"; // ✅ Tambahan penting agar frontend bisa akses backend

// Import semua route
import authRouter from "./routes/auth.route";
import genreRouter from "./routes/genre.route";
import bookRouter from "./routes/book.route";
import transactionRouter from "./routes/transaction.route";

// Load variabel dari .env
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// --- Middleware global ---
app.use(cors()); // ✅ Izinkan request dari frontend (React)
app.use(express.json()); // Parsing JSON body

// --- Routes utama ---
app.get("/", (req: Request, res: Response) => {
  res.send("Welcome to IT Literature Shop API!");
});

app.use("/auth", authRouter);
app.use("/genre", genreRouter);
app.use("/books", bookRouter);
app.use("/transactions", transactionRouter);

// --- Global Error Handler ---
app.use(
  (err: Error, req: Request, res: Response, next: NextFunction) => {
    console.error(err.stack);
    res
      .status(500)
      .json({ message: "Something went wrong!", error: err.message });
  }
);

// --- Jalankan server ---
app.listen(PORT, () => {
  console.log(`✅ Server is running on http://localhost:${PORT}`);
});
