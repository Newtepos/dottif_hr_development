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
exports.editUserInfo = exports.deleteUser = exports.createUser = void 0;
const client_1 = require("@prisma/client");
const createUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, password } = req.body;
    const prisma = new client_1.PrismaClient();
    try {
        const result = yield prisma.$transaction((tx) => __awaiter(void 0, void 0, void 0, function* () {
            let user;
            try {
                user = yield tx.user.create({
                    data: {
                        email,
                        password,
                    },
                });
            }
            catch (error) {
                if (error.code === 'P2002') { // Unique constraint violation
                    throw new Error("User with this email already exists");
                }
                throw new Error("Failed to create user");
            }
            try {
                yield tx.userDetails.create({
                    data: {
                        userId: user.id,
                        name: null,
                        phone: null,
                        address: null,
                        position: null,
                    },
                });
            }
            catch (error) {
                if (error.code === 'P2002') { // Unique constraint violation
                    throw new Error("User details already exist for this user");
                }
                throw new Error("Failed to create user details");
            }
            try {
                const allLeaveTypes = yield tx.leaveType.findMany();
                if (allLeaveTypes.length === 0) {
                    throw new Error("No leave types found in the system");
                }
                const leaveBalancePromises = allLeaveTypes.map(leaveType => tx.leaveBalance.create({
                    data: {
                        userId: user.id,
                        leaveTypeId: leaveType.id,
                        totalDays: leaveType.baseDays,
                    },
                }));
                yield Promise.all(leaveBalancePromises);
            }
            catch (error) {
                if (error.message === "No leave types found in the system") {
                    throw error;
                }
                if (error.code === 'P2002') { // Unique constraint violation
                    throw new Error("Leave balance already exists for this user");
                }
                throw new Error("Failed to create leave balances");
            }
            return user;
        }));
        res.status(201).json({
            success: true,
            message: "User created successfully",
            data: result
        });
    }
    catch (error) {
        console.error('Error creating user:', error);
        if (error.message.includes("already exists") || error.message.includes("already exist")) {
            return res.status(409).json({
                success: false,
                message: error.message
            });
        }
        if (error.message === "No leave types found in the system") {
            return res.status(500).json({
                success: false,
                message: "System configuration error: No leave types configured"
            });
        }
        return res.status(500).json({
            success: false,
            message: "Failed to create user. Please try again."
        });
    }
    finally {
        yield prisma.$disconnect();
    }
});
exports.createUser = createUser;
const deleteUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.body;
    const prisma = new client_1.PrismaClient();
    const user = yield prisma.user.delete({
        where: { id: id }
    });
    res.status(200).json(user);
});
exports.deleteUser = deleteUser;
const editUserInfo = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const response = {
        user: null,
        userDetails: null,
        employeeRelation: null,
    };
    const userId = parseInt(req.params.id);
    const userDetails = {
        name: req.body.name,
        phone: req.body.phone,
        address: req.body.address,
        position: req.body.position,
    };
    if (!req.body.hasOwnProperty("name"))
        delete userDetails.name;
    if (!req.body.hasOwnProperty("phone"))
        delete userDetails.phone;
    if (!req.body.hasOwnProperty("address"))
        delete userDetails.address;
    if (!req.body.hasOwnProperty("position"))
        delete userDetails.position;
    const prisma = new client_1.PrismaClient();
    if (Object.keys(userDetails).length !== 0) {
        const userDetailsResult = yield prisma.userDetails.update({
            where: { userId: userId },
            data: userDetails,
        });
        response.userDetails = userDetailsResult;
    }
    if (req.body.hasOwnProperty("password")) {
        const userPassword = req.body.password;
        const userResult = yield prisma.user.update({
            where: { id: userId },
            data: { password: userPassword },
        });
        response.user = userResult;
    }
    const employeeRelation = {
        employeeId: userId,
        employerId: req.body.employerId,
    };
    if (!req.body.hasOwnProperty("employerId"))
        delete employeeRelation.employerId;
    if (Object.keys(employeeRelation).length !== 0) {
        const upsertEmployeeRelation = yield prisma.employeeRelation.upsert({
            where: { employeeId_employerId: { employeeId: userId, employerId: req.body.employerId } },
            update: employeeRelation,
            create: employeeRelation,
        });
        response.employeeRelation = upsertEmployeeRelation;
        res.status(200).json(response);
    }
});
exports.editUserInfo = editUserInfo;
