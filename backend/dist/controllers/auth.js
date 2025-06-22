"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = void 0;
const client_1 = require("@prisma/client");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const login = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, password } = req.body;
    const prisma = new client_1.PrismaClient();
    const user = yield prisma.user.findUnique({
        where: { email: email }
    });
    if (!user)
        return res.status(401).json({ message: "Invalid email or password" });
    if (user.password !== password)
        return res.status(401).json({ message: "Invalid email or password" });
    const userDetails = yield prisma.userDetails.findUnique({
        where: { userId: user.id }
    });
    const tokenPayload = {
        userId: user.id,
        name: userDetails === null || userDetails === void 0 ? void 0 : userDetails.name,
        email: user.email,
    };
    const token = jsonwebtoken_1.default.sign(tokenPayload, process.env.JWT_SECRET, { expiresIn: '1h', algorithm: 'HS256' });
    res.cookie('token', token, {
        httpOnly: false,
        secure: true,
        maxAge: 3600000,
        sameSite: 'strict',
    });
    res.status(200).json({ message: "Login successful", token: token });
});
exports.login = login;
