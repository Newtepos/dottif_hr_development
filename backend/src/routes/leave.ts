import express from "express";
import { createLeaveRequest, getLeaves, getLeaveTypeList, downloadAttachment  } from "../controllers/leave";
const router = express.Router();

router.post("/", createLeaveRequest);
router.get("/", getLeaves);
router.get("/leave-type-option", getLeaveTypeList);
router.get("/download/:id", downloadAttachment);

export default router;
