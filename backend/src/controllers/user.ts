import { PrismaClient } from "@prisma/client";

const initAllLeaveBalance = async (userId: number, prisma?: PrismaClient) => {
    const client = prisma || new PrismaClient();
    
    const leaveTypes = [
        { type: "VACATION" as const, totalDays: 10 },
        { type: "MEDICAL" as const, totalDays: 10 },
        { type: "BUSINESS" as const, totalDays: 10 }
    ] as const;

    try {
        const leaveBalances = await client.leaveBalance.createMany({
            data: leaveTypes.map(({ type, totalDays }) => ({
                userId: userId,
                leaveType: type,
                totalDays: totalDays,
                usedDays: 0,
                remainingDays: totalDays,
            })),
            skipDuplicates: true, // Prevent duplicate entries if function is called multiple times
        });

        // Return the created records (createMany doesn't return the actual records)
        const createdBalances = await client.leaveBalance.findMany({
            where: {
                userId: userId,
                leaveType: {
                    in: leaveTypes.map(lt => lt.type)
                }
            }
        });

        return createdBalances;
    } catch (error) {
        console.error('Error initializing leave balances:', error);
        throw new Error(`Failed to initialize leave balances for user ${userId}: ${error.message}`);
    } finally {
        // Only disconnect if we created our own client instance
        if (!prisma) {
            await client.$disconnect();
        }
    }
};

export const createUser = async (req, res) => {
    const { email, password } = req.body;
    const prisma = new PrismaClient();
    const user = await prisma.user.create({
        data: {
            email,
            password,
        },
    });
    await initAllLeaveBalance(user.id, prisma);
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