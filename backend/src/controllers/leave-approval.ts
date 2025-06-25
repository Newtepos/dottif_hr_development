import { PrismaClient, LeaveStatus } from "@prisma/client";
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

type leaveRequestDB = leaveRequest & { user: { userDetails: { name: string } } }

export const getLeaveApprovalByManager = async (req, res) => {
    const employerId: number = req.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = 6;
    const skip = (page - 1) * limit;

    //Find employee id by employeerId
    const employeeIdList: { employeeId: number }[] = await prisma.employeeRelation.findMany({
        where: { employerId: employerId },
        select: { employeeId: true }
    });

    if (employeeIdList.length === 0)  return res.status(200).json({
        data: [],
        pagination: {
            currentPage: page,
            totalPages: 0,
            totalItems: 0,
            itemsPerPage: limit
        }
    });

    const whereCondition = { userId: { in: employeeIdList.map(relation => relation.employeeId) }, status: LeaveStatus.PENDING };

    // Get total count for pagination metadata
    const totalItems = await prisma.leaveRequest.count({
        where: whereCondition
    });

    // Find leave request by employee id with user details
    const leaveRequestData: leaveRequestDB[] = await prisma.leaveRequest.findMany({
        where: whereCondition,
        select: { 
            id: true, 
            userId: true, 
            leaveTypeId: true, 
            startDate: true, 
            endDate: true, 
            daysRequested: true, 
            reason: true, 
            attachmentPath: true, 
            attachmentOriginalName: true, 
            status: true,
            user: {
                select: {
                    userDetails: {
                        select: {
                            name: true
                        }
                    }
                }
            }
        },
        skip: skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
    });

    const leaveRequestList: (leaveRequest & { name: string | null })[] = leaveRequestData.map(request => ({
        id: request.id,
        userId: request.userId,
        leaveTypeId: request.leaveTypeId,
        startDate: request.startDate,
        endDate: request.endDate,
        daysRequested: request.daysRequested,
        reason: request.reason,
        attachmentPath: request.attachmentPath,
        attachmentOriginalName: request.attachmentOriginalName,
        status: request.status,
        name: request.user?.userDetails?.name || null
    }));

    const totalPages = Math.ceil(totalItems / limit);
    
    res.status(200).json({
        data: leaveRequestList,
        pagination: {
            currentPage: page,
            totalPages: totalPages,
            totalItems: totalItems,
            itemsPerPage: limit
        }
    })
};
