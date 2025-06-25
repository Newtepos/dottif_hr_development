import './utills/loadEnv.js';
import express, { RequestHandler } from "express";
import bodyParser from "body-parser";
import multer from "multer";
import leaveRoutes from "./routes/leave";
import userRoutes from "./routes/user";
import authRoutes from "./routes/auth";
import permissionRoutes from "./routes/permission";
import leaveRequestRoutes from "./routes/leave-request";
import leaveApprovalRoutes from "./routes/leave-approval";
import roleRoutes from "./routes/roles";
import { initLeaveTypes } from "./utills/init-db";
// import { isAuth } from "./middleware/is-auth.js";
import cookieParser from 'cookie-parser';
const app = express();

app.use(bodyParser.json());
app.use(cookieParser());
app.use(multer().single("file"));

const corsMiddleware: RequestHandler = (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Methods', 'OPTIONS, GET, POST, PUT, PATCH, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  next();
};

app.use(corsMiddleware);

app.use("/login", authRoutes);
app.use("/leave", leaveRoutes);
app.use("/user", userRoutes);
app.use("/permission", permissionRoutes);
app.use("/roles", roleRoutes);
app.use("/leave-request", leaveRequestRoutes);
app.use("/leave-approval", leaveApprovalRoutes);


//handle throw error
app.use((err, req, res, next) => {
  res.status(err.statusCode || 500).json({ message: err.message || "Internal Server Error" });
});

initLeaveTypes();

app.listen(process.env.PORT, () => {
  console.log(`Server is running on port ${process.env.PORT}`);
});

