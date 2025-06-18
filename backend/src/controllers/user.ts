import { PrismaClient } from "@prisma/client";

export const createUser = async (req, res) => {
    const { email, password } = req.body;
    const prisma = new PrismaClient();
    const user = await prisma.user.create({
        data: {
            email,
            password,
        },
    });
    res.status(201).json(user);
};

export const deleteUser = async (req, res) => {
    const { id } = req.body;
    const prisma = new PrismaClient();
    const user = await prisma.user.delete({
        where: { id: id }
    });
    res.status(200).json(user);
}

export const editUser = async (req, res) => {
    const { id, email, password, employerIds } = req.body;
    const prisma = new PrismaClient();
    
    try {
        // First, delete all existing employer relationships
        if (employerIds) {
            await prisma.employeeRelation.deleteMany({
                where: {
                    employeeId: id
                }
            });
        }

        const user = await prisma.user.update({
            where: { id: id },
            data: {
                ...(email && { email }),
                ...(password && { password }),
                // Create new employer relationships
                ...(employerIds && employerIds.length > 0 && {
                    employees: {
                        create: employerIds.map(employerId => ({
                            employer: {
                                connect: { id: employerId }
                            }
                        }))
                    }
                })
            },
            include: {
                employees: {
                    include: {
                        employer: true
                    }
                }
            }
        });
        res.status(200).json(user);
    } catch (error) {
        console.error('Error updating user:', error);
        res.status(400).json({ error: error.message });
    }
};