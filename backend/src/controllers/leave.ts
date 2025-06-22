import { sendEmail } from "../utills/email.js";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export const createLeaveRequest = async (req, res) => {

  const userId = parseInt(req.body.userId);
  const leaveTypeId = parseInt(req.body.leaveTypeId);
  const daysRequested = parseInt(req.body.daysRequested);

  const leaveRequest = {
    userId: userId,
    leaveTypeId: leaveTypeId,
    startDate: req.body.startDate,
    endDate: req.body.endDate,
    daysRequested: daysRequested,
  }
  try {
    // Create Leave Transaction
    const leaveRequestResult = await prisma.leaveRequest.create({
      data: leaveRequest
    });

    // Update Leave Balance
    const currentLeaveBalance = await prisma.leaveBalance.findFirst({
      where: { userId: userId, leaveTypeId: leaveTypeId },
    })

    if (currentLeaveBalance) {
      const newLeaveBalance = currentLeaveBalance.totalDays - daysRequested;
      const newUsedDays = currentLeaveBalance.usedDays + daysRequested;
      const leaveBalanceResult = await prisma.leaveBalance.update({
        where: { id: currentLeaveBalance.id },
        data: { usedDays: newUsedDays, remainingDays: newLeaveBalance },
      });
      res.status(201).json({ message: "Leave Request Created", leaveRequest: leaveBalanceResult });
    }
  } catch (error) {
    console.log(error)
    res.status(500).json({ message: "Internal Server Error" });
  }
}

export const updateLeaveRequestStatus = async (req, res) => {
  const leaveRequestId = parseInt(req.params.id);
  const status = req.body.status;
  let leaveRequest;
  try {
    leaveRequest = await prisma.leaveRequest.update({
      where: { id: leaveRequestId, status: "PENDING" },
      data: { status: status },
    })
  } catch (error) {
    res.status(500).json({ message: error.meta.cause });
  }

  if (status === "REJECTED") {
    const currentLeaveBalance = await prisma.leaveBalance.findFirst({
      where: { userId: leaveRequest.userId, leaveTypeId: leaveRequest.leaveTypeId },
    })
    if (currentLeaveBalance) {
      const newUsedDays = currentLeaveBalance.usedDays - leaveRequest.daysRequested;
      const newLeaveBalance = currentLeaveBalance.totalDays - newUsedDays;
      const leaveBalanceResult = await prisma.leaveBalance.update({
        where: { id: currentLeaveBalance.id },
        data: { usedDays: newUsedDays, remainingDays: newLeaveBalance },
      });
    }
  }
  res.status(200).json({ message: "Leave Request Status Updated", leaveRequest: leaveRequest });
}

export const getLeaveTypeList = async (req, res) => {
  const leaveTypeList = await prisma.leaveType.findMany();
  res.status(200).json({ message: "Leave Type List", leaveTypeList: leaveTypeList });
}


export const getLeaves = async (req, res) => {
  res.status(200).json({ message: "Leave" });
};

