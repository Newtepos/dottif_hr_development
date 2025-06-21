import express from "express";
import { createLeaveRequest, getLeaves  } from "../controllers/leave";
const router = express.Router();

router.post("/", createLeaveRequest);
router.get("/", getLeaves);

export default router;
