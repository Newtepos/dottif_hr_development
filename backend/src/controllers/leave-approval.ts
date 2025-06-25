import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

type leaveRequest = {
    id: number;
    userId: number;
    leaveTypeId: number;
    endDate: Date;
    startDate: Date;
    daysRequested: number;
    reason: string;
    attachmentPath: string;
    attachmentOriginalName: string;
    status: string;
}

export const getLeaveApprovalByManager = async (req, res) => {
    const employerId: number = req.userId;

    //Find employee id by employeerId
    const employeeIdList: { employeeId: number }[] = await prisma.employeeRelation.findMany({
        where: { employerId: employerId },
        select: { employeeId: true }
    });

    if (employeeIdList.length === 0)  return res.status(200).json([]);

    // Find leave request by employee id
    const leaveRequestList: leaveRequest[] = await prisma.leaveRequest.findMany({
        where: { userId: { in: employeeIdList.map(relation => relation.employeeId) }, status: "PENDING" },
        select: { id: true, userId: true, leaveTypeId: true, startDate: true, endDate: true, daysRequested: true, reason: true, attachmentPath: true, attachmentOriginalName: true, status: true }
    });
    
    res.status(200).json(leaveRequestList)
};
