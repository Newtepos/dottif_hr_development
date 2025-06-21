import { PrismaClient } from "@prisma/client";

export const initLeaveTypes = async () => {
    const prisma = new PrismaClient();
    try {
        const leaveTypes = await prisma.LeaveType.createMany({
            data: [
                { name: "Vacation", baseDays: 10 },
                { name: "Medical", baseDays: 30 },
                { name: "Business", baseDays: 10 },
            ],
        });
        console.log(leaveTypes);
    } catch (error) {
        console.log("Already Created");
    } finally {
       console.log("Create Done")
    }
}
