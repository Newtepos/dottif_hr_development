import express from "express";
import { createLeaveRequest, getLeaves, getLeaveTypeList  } from "../controllers/leave";
const router = express.Router();

router.post("/", createLeaveRequest);
router.get("/", getLeaves);
router.get("/leave-type-option", getLeaveTypeList);

export default router;
