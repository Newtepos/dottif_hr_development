import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "dottifdev@gmail.com",
    pass: "qgcz opld yutn ovhj",
  },
});

export const sendEmail = async (to, subject, text) => {
  const mailOptions = {
    from: "dottifdev@gmail.com",
    to,
    subject,
    text,
  };
  await transporter.sendMail(mailOptions);
};


