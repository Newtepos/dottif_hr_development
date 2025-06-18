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
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLeaves = exports.createLeave = void 0;
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
const createLeave = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { leaveType, userId } = req.body;
    const leave = yield prisma.leaveRequest.create({
        data: {
            leaveType,
            userId,
        },
    });
    const employer = yield prisma.user.findMany({
        where: {
            employees: {
                some: {
                    employeeId: userId,
                },
            },
        },
    });
    console.log(employer);
    // Test Send Email
    // await sendEmail("dottifdev2@gmail.com", "Test Email", "This is a test email");
    res.status(201).json({ message: "Leave" });
});
exports.createLeave = createLeave;
const getLeaves = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const user = yield prisma.user.findMany();
    // res.status(200).json(user);
    res.status(200).json({ message: "Leave" });
});
exports.getLeaves = getLeaves;
