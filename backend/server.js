const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const Admin = require("./models/Admin");

// Load Env (Vercel injects environment variables directly)
if (!process.env.VERCEL) {
  require("dotenv").config();
}

const app = express();

app.use(cors());
app.use(express.json());

// Connect DB (cached for serverless environments)
const dbUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/eventDB";
let connectionPromise = null;
let adminSeeded = false;

mongoose.connection.on("error", (err) => {
  console.error("MongoDB Connection Error:", err);
});

async function seedDefaultAdmin() {
  if (adminSeeded) return;
  const adminCount = await Admin.countDocuments();
  if (adminCount === 0) {
    const hashedPassword = await bcrypt.hash("admin123", 10);
    const defaultAdmin = new Admin({
      username: "admin",
      password: hashedPassword
    });
    await defaultAdmin.save();
    console.log("Default admin seeded: admin / admin123");
  }
  adminSeeded = true;
}

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    await seedDefaultAdmin();
    return mongoose.connection;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(dbUri, { serverSelectionTimeoutMS: 5000 })
      .then(async (conn) => {
        console.log("MongoDB Connected");
        try {
          await seedDefaultAdmin();
        } catch (err) {
          console.error("Admin seeding error:", err);
        }
        return conn;
      })
      .catch((err) => {
        connectionPromise = null;
        throw err;
      });
  }

  return connectionPromise;
}

// Eagerly connect on startup
connectDB().catch((err) => console.error("MongoDB Connection Error:", err));

app.get(["/", "/api", "/api/health", "/_/backend"], (req, res) => {
  res.send("Server Running");
});

// Ensure DB is connected before handling API requests
app.use(["/api", "/_/backend/api"], async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("MongoDB Connection Error:", err);
    res.status(500).json({
      message: "Database connection failed. Ensure MONGODB_URI is configured."
    });
  }
});

// Mount Modular Routes (support both root and /_/backend prefix)
app.use(["/api/auth", "/_/backend/api/auth"], require("./routes/auth"));
app.use(["/api/events", "/_/backend/api/events"], require("./routes/events"));
app.use(
  ["/api/participants", "/_/backend/api/participants"],
  require("./routes/participants")
);

// Express 5 error handler
app.use((err, req, res, next) => {
  console.error("Unhandled Express Error:", err);
  res.status(err.status || 500).json({
    message: err.message || "Internal server error"
  });
});

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
