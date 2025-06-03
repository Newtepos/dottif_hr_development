import './utills/loadEnv.js';
import express from "express";
import leaveRoutes from "./routes/leave.js";
import userRoutes from "./routes/user.js";
import bodyParser from "body-parser";

const app = express();

app.use(bodyParser.json());

app.get("/", (req, res) => {
  res.send("Hello World");
});

app.use("/leave", leaveRoutes);
app.use("/user", userRoutes);

app.listen(process.env.PORT, () => {
  console.log(`Server is running on port ${process.env.PORT}`);
});

