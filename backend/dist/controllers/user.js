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
exports.editUserDetails = exports.editUser = exports.deleteUser = exports.createUser = void 0;
const client_1 = require("@prisma/client");
const createUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, password } = req.body;
    const prisma = new client_1.PrismaClient();
    const user = yield prisma.user.create({
        data: {
            email,
            password,
        },
    });
    yield prisma.userDetails.create({
        data: {
            userId: user.id,
            name: null,
            phone: null,
            address: null,
            position: null,
        },
    });
    res.status(201).json(user);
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
const editUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id, email, password, employerIds } = req.body;
    const prisma = new client_1.PrismaClient();
    try {
        // First, delete all existing employer relationships
        if (employerIds) {
            yield prisma.employeeRelation.deleteMany({
                where: {
                    employeeId: id
                }
            });
        }
        const user = yield prisma.user.update({
            where: { id: id },
            data: Object.assign(Object.assign(Object.assign({}, (email && { email })), (password && { password })), (employerIds && employerIds.length > 0 && {
                employees: {
                    create: employerIds.map(employerId => ({
                        employer: {
                            connect: { id: employerId }
                        }
                    }))
                }
            })),
            include: {
                employees: {
                    include: {
                        employer: true
                    }
                }
            }
        });
        res.status(200).json(user);
    }
    catch (error) {
        console.error('Error updating user:', error);
        res.status(400).json({ error: error.message });
    }
});
exports.editUser = editUser;
const editUserDetails = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const id = req.params.id;
    const { name, phone, address, position } = req.body;
    const prisma = new client_1.PrismaClient();
    const userDetails = yield prisma.userDetails.update({
        where: { userId: id },
        data: { name, phone, address, position },
    });
    res.status(200).json(userDetails);
});
exports.editUserDetails = editUserDetails;
