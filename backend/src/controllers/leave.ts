import { sendEmail } from "../utills/email.js";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export const createLeave = async (req, res) => {
  const { leaveType, userId, startDate, endDate, daysRequested, reason } = req.body;
  const leave = await prisma.leaveRequest.create({
    data: {
      leaveType,
      userId,
      startDate,
      endDate,
      daysRequested,
      reason,
    },
  });
  const employer = await prisma.user.findMany({
    where: {
      employees: {
        some: {
          employeeId: userId,
        },
      },
    },
  });
  console.log(employer);
  // Test Send Email
  // await sendEmail("dottifdev2@gmail.com", "Test Email", "This is a test email");
  res.status(201).json({ message: "Leave" });
};

export const getLeaves = async (req, res) => {
  const user = await prisma.user.findMany();
  // res.status(200).json(user);
  res.status(200).json({ message: "Leave" });
};

