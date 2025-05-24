import express from "express";
import { createLeave } from "../controllers/leave.js";
const router = express.Router();

router.post("/", createLeave);

export default router;
