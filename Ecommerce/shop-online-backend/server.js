// server.js - connects to MongoDB and starts the API
import dotenv from "dotenv";
import app from "./app.js";
import connectDB from "./lib/dbConnect.js";

dotenv.config({ quiet: true });
const PORT = process.env.PORT || 5000;

await connectDB();

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
