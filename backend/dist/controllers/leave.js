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
exports.getLeaves = exports.getLeaveTypeList = exports.updateLeaveRequestStatus = exports.createLeaveRequest = void 0;
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
const createLeaveRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const userId = parseInt(req.body.userId);
    const leaveTypeId = parseInt(req.body.leaveTypeId);
    const daysRequested = parseInt(req.body.daysRequested);
    const leaveRequest = {
        userId: userId,
        leaveTypeId: leaveTypeId,
        startDate: req.body.startDate,
        endDate: req.body.endDate,
        daysRequested: daysRequested,
    };
    try {
        // Create Leave Transaction
        const leaveRequestResult = yield prisma.leaveRequest.create({
            data: leaveRequest
        });
        // Update Leave Balance
        const currentLeaveBalance = yield prisma.leaveBalance.findFirst({
            where: { userId: userId, leaveTypeId: leaveTypeId },
        });
        if (currentLeaveBalance) {
            const newUsedDays = currentLeaveBalance.usedDays + daysRequested;
            const newLeaveBalance = currentLeaveBalance.totalDays - newUsedDays;
            const leaveBalanceResult = yield prisma.leaveBalance.update({
                where: { id: currentLeaveBalance.id },
                data: { usedDays: newUsedDays, remainingDays: newLeaveBalance },
            });
            res.status(201).json({ message: "Leave Request Created", leaveRequest: leaveBalanceResult });
        }
    }
    catch (error) {
        console.log(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
});
exports.createLeaveRequest = createLeaveRequest;
const updateLeaveRequestStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const leaveRequestId = parseInt(req.params.id);
    const status = req.body.status;
    let leaveRequest;
    try {
        leaveRequest = yield prisma.leaveRequest.update({
            where: { id: leaveRequestId, status: "PENDING" },
            data: { status: status },
        });
    }
    catch (error) {
        res.status(500).json({ message: error.meta.cause });
    }
    if (status === "REJECTED") {
        const currentLeaveBalance = yield prisma.leaveBalance.findFirst({
            where: { userId: leaveRequest.userId, leaveTypeId: leaveRequest.leaveTypeId },
        });
        if (currentLeaveBalance) {
            const newUsedDays = currentLeaveBalance.usedDays - leaveRequest.daysRequested;
            const newLeaveBalance = currentLeaveBalance.totalDays - newUsedDays;
            const leaveBalanceResult = yield prisma.leaveBalance.update({
                where: { id: currentLeaveBalance.id },
                data: { usedDays: newUsedDays, remainingDays: newLeaveBalance },
            });
        }
    }
    res.status(200).json({ message: "Leave Request Status Updated", leaveRequest: leaveRequest });
});
exports.updateLeaveRequestStatus = updateLeaveRequestStatus;
const getLeaveTypeList = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const leaveTypeList = yield prisma.leaveType.findMany();
    res.status(200).json({ message: "Leave Type List", leaveTypeList: leaveTypeList });
});
exports.getLeaveTypeList = getLeaveTypeList;
const getLeaves = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    res.status(200).json({ message: "Leave" });
});
exports.getLeaves = getLeaves;
