import { PrismaClient } from "@prisma/client";
import jwt from 'jsonwebtoken';

export const login = async (req, res, next) => {
    const { email, password } = req.body; 
    const prisma = new PrismaClient();
    const user = await prisma.user.findUnique({
        where: { email: email }
    });
    if (!user)  return res.status(401).json({ message: "Invalid email or password" });
    if (user.password !== password)  return res.status(401).json({ message: "Invalid email or password" });
    const token = jwt.sign({ userId: user.id, expireDate: new Date(Date.now() + 3600000) }, process.env.JWT_SECRET, { expiresIn: '1h' }, { algorithm: 'HS256' });
    
    res.cookie('token', token, {
        httpOnly: false,
        secure: true, 
        maxAge: 3600000,
        sameSite: 'strict',
    });
    
    res.status(200).json({ message: "Login successful", token: token });
}


