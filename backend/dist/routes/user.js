"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const user_1 = require("../controllers/user");
const router = express_1.default.Router();
router.post("/", user_1.createUser);
router.put("/", user_1.editUser);
router.delete("/", user_1.deleteUser);
router.put("/detail/:id", user_1.editUserDetails);
exports.default = router;
