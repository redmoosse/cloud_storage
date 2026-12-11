/**
 * @file authMiddleware.js
 * @brief Middleware for verifying JWT authentication tokens.
 */

const jwt = require('jsonwebtoken');

/**
 * @brief Verifies the JWT token from the Authorization header or query parameter.
 * @param {Object} req - Express HTTP request object.
 * @param {Object} res - Express HTTP response object.
 * @param {Function} next - Callback to pass control to the next middleware.
 * @returns {void}
 */
const authMiddleware = (req, res, next) => {
    if (req.method === 'OPTIONS') {
        return next();
    }

    try {
        let token;
        const authHeader = req.headers.authorization;
        
        if (authHeader && authHeader.startsWith('Bearer ') && authHeader !== 'Bearer null' && authHeader !== 'Bearer undefined') {
            token = authHeader.split(' ')[1];
        } else if (req.query.token && req.query.token !== 'null' && req.query.token !== 'undefined') {
            token = req.query.token;
        }

        if (!token) {
            return res.status(401).json({ message: 'Відсутній токен доступу' });
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        req.user = {
            id: decoded.id,
            email: decoded.email
        };
        
        next();
    } catch (error) {
        console.error('Помилка Middleware:', error.message);
        return res.status(401).json({ message: 'Токен недійсний або застарів' });
    }
};

module.exports = authMiddleware;