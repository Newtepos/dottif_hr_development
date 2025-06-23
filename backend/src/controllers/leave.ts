import { sendEmail } from "../utills/email.js";
import { PrismaClient } from "@prisma/client";
import { getLeaveTypeCache, setLeaveTypeCache } from "../utills/cache-manager.js";
import fs from 'fs';
import path from 'path';
const prisma = new PrismaClient();

export const createLeaveRequest = async (req, res) => {

  const userId = parseInt(req.body.userId);
  const leaveTypeId = parseInt(req.body.leaveTypeId);
  const daysRequested = parseInt(req.body.daysRequested);

  // Handle file upload
  let attachmentPath = null;
  let attachmentOriginalName = null;
  
  if (req.file) {
    // Create uploads directory if it doesn't exist
    const uploadsDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    
    // Generate unique filename
    const fileExtension = path.extname(req.file.originalname);
    const fileName = `leave_${userId}_${Date.now()}${fileExtension}`;
    attachmentPath = path.join(uploadsDir, fileName);
    attachmentOriginalName = req.file.originalname;
    
    // Save file to disk
    fs.writeFileSync(attachmentPath, req.file.buffer);
  }

  const leaveRequest = {
    userId: userId,
    leaveTypeId: leaveTypeId,
    startDate: req.body.startDate,
    endDate: req.body.endDate,
    daysRequested: daysRequested,
    attachmentPath: attachmentPath,
    attachmentOriginalName: attachmentOriginalName,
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
      const newUsedDays = currentLeaveBalance.usedDays + daysRequested;
      const newLeaveBalance = currentLeaveBalance.totalDays - newUsedDays;
      const leaveBalanceResult = await prisma.leaveBalance.update({
        where: { id: currentLeaveBalance.id },
        data: { usedDays: newUsedDays, remainingDays: newLeaveBalance },
      });
      res.status(201).json({ 
        message: "Leave Request Created", 
        leaveRequest: {
          ...leaveRequestResult,
          leaveBalance: leaveBalanceResult
        }
      });
    } else {
      res.status(201).json({ 
        message: "Leave Request Created", 
        leaveRequest: leaveRequestResult
      });
    }
  } catch (error) {
    // Clean up uploaded file if database operation fails
    if (attachmentPath && fs.existsSync(attachmentPath)) {
      fs.unlinkSync(attachmentPath);
    }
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
  try {
    // Try to get data from cache first
    const cachedLeaveTypes = await getLeaveTypeCache();
    
    if (cachedLeaveTypes) {
      console.log('Returning leave types from cache');
      return res.status(200).json({ 
        message: "Leave Type List (from cache)", 
        leaveTypeList: cachedLeaveTypes 
      });
    }
    
    // If not in cache, fetch from database
    console.log('Fetching leave types from database');
    const leaveTypeList = await prisma.leaveType.findMany();
    
    await setLeaveTypeCache(leaveTypeList);
    
    res.status(200).json({ 
      message: "Leave Type List", 
      leaveTypeList: leaveTypeList 
    });
  } catch (error) {
    console.error('Error in getLeaveTypeList:', error);
    
    // If Redis fails, fallback to database query
    try {
      const leaveTypeList = await prisma.leaveType.findMany();
      res.status(200).json({ 
        message: "Leave Type List (fallback)", 
        leaveTypeList: leaveTypeList 
      });
    } catch (dbError) {
      console.error('Database error:', dbError);
      res.status(500).json({ message: "Internal Server Error" });
    }
  }
}


export const getLeaveRemainingDays = async (req, res) => {
  const userId = req.userId;
  const leaveBalance = await prisma.leaveBalance.findMany({
    where: { userId: userId },
  })
  res.status(200).json({leaveBalance: leaveBalance.map(e => ({
    totalDays: e.totalDays,
    usedDays: e.usedDays,
    leaveTypeId: e.leaveTypeId,
    remainingDays: e.remainingDays
  })) });
};

export const downloadAttachment = async (req, res) => {
  try {
    const leaveRequestId = parseInt(req.params.id);
    const leaveRequest = await prisma.leaveRequest.findUnique({
      where: { id: leaveRequestId },
      select: { attachmentPath: true, attachmentOriginalName: true }
    });

    if (!leaveRequest || !leaveRequest.attachmentPath) {
      return res.status(404).json({ message: "File not found" });
    }

    if (!fs.existsSync(leaveRequest.attachmentPath)) {
      return res.status(404).json({ message: "File not found on server" });
    }

    res.download(leaveRequest.attachmentPath, leaveRequest.attachmentOriginalName || 'attachment');
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

