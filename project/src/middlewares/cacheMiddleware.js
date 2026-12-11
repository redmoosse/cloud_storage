/**
 * @file cacheMiddleware.js
 * @brief Middleware for caching GET request responses in Redis.
 */

const redisClient = require('../redisClient');

/**
 * @brief Creates middleware to cache JSON responses in Redis for a specified duration.
 * @param {number} [duration=3600] - Cache TTL in seconds.
 * @returns {Function} Express middleware function.
 */
const cacheMiddleware = (duration = 3600) => {
    return async (req, res, next) => {
        if (req.method !== 'GET') return next();

        const key = `cache:${req.originalUrl}_${req.user?.id || 'guest'}`;

        try {
            const cachedResponse = await redisClient.get(key);
            if (cachedResponse) {
                return res.status(200).json(JSON.parse(cachedResponse));
            }

            const originalJson = res.json.bind(res);
            
            res.json = (body) => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    redisClient.setEx(key, duration, JSON.stringify(body));
                }
                return originalJson(body);
            };

            next();
        } catch (error) {
            console.error('Error Cache Middleware:', error);
            next(); 
        }
    };
};

module.exports = cacheMiddleware;