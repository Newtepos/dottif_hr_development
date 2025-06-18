import './src/utills/loadEnv.js';
import express from "express";
import leaveRoutes from "./src/routes/leave.js";
import userRoutes from "./src/routes/user.js";
import bodyParser from "body-parser";
import authRoutes from "./src/routes/auth.js";
import { isAuth } from "./src/middleware/is-auth.js";
import cookieParser from 'cookie-parser';
const app = express();

app.use(bodyParser.json());
app.use(cookieParser());
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Methods', 'OPTIONS, GET, POST, PUT, PATCH, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.get("/", (req, res) => {
  res.send("Hello World");
});

app.use("/login", authRoutes);

app.use("/leave", leaveRoutes);
app.use("/user", userRoutes);

app.listen(process.env.PORT, () => {
  console.log(`Server is running on port ${process.env.PORT}`);
});

