import { PrismaClient } from "@prisma/client";
import jwt from 'jsonwebtoken';

export const login = async (req, res) => {
    const { email, password } = req.body; 
    const prisma = new PrismaClient();
    const user = await prisma.user.findUnique({
        where: { email: email }
    });
    if (!user)  return res.status(401).json({ message: "Invalid email or password" });
    if (user.password !== password)  return res.status(401).json({ message: "Invalid email or password" });
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.status(200).json({ message: "Login successful", token: token });
}


