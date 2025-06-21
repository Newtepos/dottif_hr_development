import { sendEmail } from "../utills/email.js";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export const createLeave = async (req, res) => {
  res.status(201).json({ message: "Leave" });
};

export const getLeaves = async (req, res) => {
  res.status(200).json({ message: "Leave" });
};

