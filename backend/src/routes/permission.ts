import express from "express";
import { createPermission } from "../controllers/permission";
const router = express.Router();

router.post("/", createPermission);

export default router;