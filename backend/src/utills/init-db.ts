import { PrismaClient } from "@prisma/client";
import { clearLeaveTypeCache } from "./cache-manager";

export const initLeaveTypes = async () => {
    const prisma = new PrismaClient();
    try {
        const leaveTypes = await prisma.leaveType.createMany({
            data: [
                { name: "Vacation", baseDays: 10 },
                { name: "Medical", baseDays: 30 },
                { name: "Business", baseDays: 10 },
            ],
        });
        console.log(leaveTypes);
        // Clear the cache since we've just created new leave types
        await clearLeaveTypeCache();
        console.log("Leave types cache cleared");
    } catch (error) {
        console.log("Already Created");
    } finally {
       console.log("Create Done")
    }
}
