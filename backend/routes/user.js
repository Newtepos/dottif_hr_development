import express from "express";
import { createUser, editUser } from "../controllers/user.js";
const router = express.Router();

router.post("/", createUser);
router.put("/", editUser);

export default router;