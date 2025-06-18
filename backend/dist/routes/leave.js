"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const leave_1 = require("../controllers/leave");
const router = express_1.default.Router();
router.post("/", leave_1.createLeave);
router.get("/", leave_1.getLeaves);
exports.default = router;
