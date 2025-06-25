import express from "express";
import { getLeaveApprovalByManager } from "../controllers/leave-approval";
const router = express.Router();

router.get("/", getLeaveApprovalByManager);


export default router;