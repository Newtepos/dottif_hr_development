import express from "express";
import { createUser, editUser, deleteUser } from "../controllers/user";
const router = express.Router();

router.post("/", createUser);
router.put("/", editUser);
router.delete("/", deleteUser);

export default router;