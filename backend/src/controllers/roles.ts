import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const createRole = async (req, res) => {
    res.status(200).json({ message: "Role created" });
}


export { createRole };
