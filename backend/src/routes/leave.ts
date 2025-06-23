import express from "express";
import { createLeaveRequest, getLeaveTypeList, downloadAttachment, getLeaveRemainingDays } from "../controllers/leave"
import { isAuth } from "../middleware/is-auth";
const router = express.Router();

router.post("/", createLeaveRequest);
router.get("/leave-remaining-days", isAuth, getLeaveRemainingDays);
router.get("/leave-type-option", getLeaveTypeList);
router.get("/download/:id", downloadAttachment);

export default router;
