import jwt from 'jsonwebtoken';
type error = {
    statusCode?: number;
    message?: string;
}

export const isAuth = (req, res, next) => {
    const authHeader = req.get('Authorization');
    if (!authHeader) {
        const error: error = new Error('Not authenticated.');
        error.statusCode = 401;
        throw error;
    }
    const token = authHeader.split(' ')[1];
    let decodeToken
    try {
        decodeToken = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        error.statusCode = 500;
        throw error;
    }
    if (!decodeToken) {
        const error: error = new Error('Not authenticated.');
        error.statusCode = 401;
        throw error;
    }
    req.userId = decodeToken.userId;
    next();
}