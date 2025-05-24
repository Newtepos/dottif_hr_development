import { sendEmail } from "../utills/email.js";

export const createLeave = async (req, res) => {
  console.log(req.body);
  // Test Send Email
  await sendEmail("dottifdev2@gmail.com", "Test Email", "This is a test email");
  res.status(201).json({ message: "Leave created successfully" });
};

