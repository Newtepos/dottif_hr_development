import { PrismaClient } from "@prisma/client";


const createPermission = async (req, res) => {
    const { name, description } = req.body;
    const prisma = new PrismaClient();
    const permission = await prisma.permissions.create({
        data: {
            name: name,
            description: description,
        },
    });
    res.status(201).json(permission);
}

export { createPermission };