import express from "express";
import leaveRoutes from "./routes/leave.js";
import bodyParser from "body-parser";

const app = express();
const port = 3000;

app.use(bodyParser.json());

app.get("/", (req, res) => {
  res.send("Hello World");
});

app.use("/leave", leaveRoutes);

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

