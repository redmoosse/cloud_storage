/**
 * @file redisClient.js
 * @brief Initializes and connects the Redis client for caching.
 * @details Creates a Redis client instance using `REDIS_URL`,
 *          registers connection and error event handlers, and connects asynchronously.
 */

const redis = require('redis');

const redisClient = redis.createClient({
    url: process.env.REDIS_URL
});

redisClient.on('error', (err) => console.log('Redis error:', err));
redisClient.on('connect', () => console.log('Successfully connected to Redis!'));

redisClient.connect().catch(console.error);

module.exports = redisClient;