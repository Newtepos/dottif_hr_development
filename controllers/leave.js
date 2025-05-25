import { sendEmail } from "../utills/email.js";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export const createLeave = async (req, res) => {
  console.log(req.body);
  // Test Send Email
  // await sendEmail("dottifdev2@gmail.com", "Test Email", "This is a test email");
  res.status(201).json({ message: "Leave Najaa" });
};

export const getLeaves = async (req, res) => {
  const user = await prisma.user.findMany();
  res.status(200).json(user);
};

