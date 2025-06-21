import { updateLeaveRequestStatus } from "../controllers/leave";
import express from "express";
const router = express.Router();

router.patch("/:id", updateLeaveRequestStatus);

export default router;