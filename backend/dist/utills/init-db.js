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
exports.initLeaveTypes = void 0;
const client_1 = require("@prisma/client");
const initLeaveTypes = () => __awaiter(void 0, void 0, void 0, function* () {
    const prisma = new client_1.PrismaClient();
    try {
        const leaveTypes = yield prisma.LeaveType.createMany({
            data: [
                { name: "Vacation", baseDays: 10 },
                { name: "Medical", baseDays: 30 },
                { name: "Business", baseDays: 10 },
            ],
        });
        console.log(leaveTypes);
    }
    catch (error) {
        console.log("Already Created");
    }
    finally {
        console.log("Create Done");
    }
});
exports.initLeaveTypes = initLeaveTypes;
