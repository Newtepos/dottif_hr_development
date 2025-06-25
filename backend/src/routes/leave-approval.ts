import express from "express";
import { getLeaveApprovalByManager } from "../controllers/leave-approval";
import { isAuth } from "../middleware/is-auth";
const router = express.Router();

router.get("/", isAuth, getLeaveApprovalByManager);


export default router;