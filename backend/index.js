import './utills/loadEnv.js';
import express from "express";
import leaveRoutes from "./routes/leave.js";
import userRoutes from "./routes/user.js";
import bodyParser from "body-parser";
import authRoutes from "./routes/auth.js";
import { isAuth } from "./middleware/is-auth.js";
const app = express();

app.use(bodyParser.json());
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'OPTIONS, GET, POST, PUT, PATCH, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.get("/", (req, res) => {
  res.send("Hello World");
});

app.use("/login", authRoutes);

app.use("/leave", isAuth, leaveRoutes);
app.use("/user", isAuth, userRoutes);

app.listen(process.env.PORT, () => {
  console.log(`Server is running on port ${process.env.PORT}`);
});

