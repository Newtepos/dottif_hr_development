import { PrismaClient } from "@prisma/client";

export const createUser = async (req, res) => {
    const { email, password } = req.body;
    const prisma = new PrismaClient();
    
    try {
        const result = await prisma.$transaction(async (tx) => {
            let user;
            try {
                user = await tx.user.create({
                    data: {
                        email,
                        password,
                    },
                });
            } catch (error) {
                if (error.code === 'P2002') { // Unique constraint violation
                    throw new Error("User with this email already exists");
                }
                throw new Error("Failed to create user");
            }

            try {
                await tx.userDetails.create({
                    data: {
                        userId: user.id,
                        name: null,
                        phone: null,
                        address: null,
                        position: null,
                    },
                });
            } catch (error) {
                if (error.code === 'P2002') { // Unique constraint violation
                    throw new Error("User details already exist for this user");
                }
                throw new Error("Failed to create user details");
            }

            try {
                const allLeaveTypes = await tx.leaveType.findMany();
                
                if (allLeaveTypes.length === 0) {
                    throw new Error("No leave types found in the system");
                }

                const leaveBalancePromises = allLeaveTypes.map(leaveType =>
                    tx.leaveBalance.create({
                        data: {
                            userId: user.id,
                            leaveTypeId: leaveType.id,
                            totalDays: leaveType.baseDays,
                        },
                    })
                );

                await Promise.all(leaveBalancePromises);
            } catch (error) {
                if (error.message === "No leave types found in the system") {
                    throw error;
                }
                if (error.code === 'P2002') { // Unique constraint violation
                    throw new Error("Leave balance already exists for this user");
                }
                throw new Error("Failed to create leave balances");
            }

            return user;
        });

        res.status(201).json({
            success: true,
            message: "User created successfully",
            data: result
        });

    } catch (error) {
        console.error('Error creating user:', error);
        
        if (error.message.includes("already exists") || error.message.includes("already exist")) {
            return res.status(409).json({ 
                success: false,
                message: error.message 
            });
        }
        
        if (error.message === "No leave types found in the system") {
            return res.status(500).json({ 
                success: false,
                message: "System configuration error: No leave types configured" 
            });
        }
        return res.status(500).json({ 
            success: false,
            message: "Failed to create user. Please try again." 
        });
        
    } finally  {
        await prisma.$disconnect();
    }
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


export const editUserDetails = async (req, res) => {
    const id = req.params.id;
    const { name, phone, address, position } = req.body;
    const prisma = new PrismaClient();
    const userDetails = await prisma.userDetails.update({
        where: { userId: id },
        data: { name, phone, address, position },
    });
    res.status(200).json(userDetails);
}
