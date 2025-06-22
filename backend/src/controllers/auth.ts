import { PrismaClient } from "@prisma/client";
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';

export const login = async (req: Request, res: Response, next: NextFunction) => {
    const { email, password } = req.body; 
    const prisma = new PrismaClient();
    const user = await prisma.user.findUnique({
        where: { email: email }
    });
    if (!user)  return res.status(401).json({ message: "Invalid email or password" });
    if (user.password !== password)  return res.status(401).json({ message: "Invalid email or password" });
    const userDetails = await prisma.userDetails.findUnique({
        where: { userId: user.id }
    })
    const tokenPayload = {
        userId: user.id,
        name: userDetails?.name,
        email: user.email,
    }
    const token = jwt.sign(tokenPayload, process.env.JWT_SECRET as string, { expiresIn: '1h' }, { algorithm: 'HS256' });
    
    res.cookie('token', token, {
        httpOnly: false,
        secure: true, 
        maxAge: 3600000,
        sameSite: 'strict',
    });
    
    res.status(200).json({ message: "Login successful", token: token });
}


