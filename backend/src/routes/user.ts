import express from "express";
import { createUser, editUserInfo, deleteUser } from "../controllers/user";
const router = express.Router();

router.post("/", createUser);
router.delete("/", deleteUser);
router.patch("/:id/details", editUserInfo);

export default router;