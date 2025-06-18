import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendEmail = async (to, subject, text) => {
    console.log(process.env.EMAIL_USER, process.env.EMAIL_PASS);
  const mailOptions = {
    from: "dottifdev@gmail.com",
    to,
    subject,
    text,
  };
  await transporter.sendMail(mailOptions);
};


