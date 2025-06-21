import express from "express";
import { createUser, editUser, deleteUser, editUserDetails } from "../controllers/user";
const router = express.Router();

router.post("/", createUser);
router.put("/", editUser);
router.delete("/", deleteUser);
router.put("/detail/:id", editUserDetails);

export default router;