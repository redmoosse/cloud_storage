/**
 * @file uploadMiddleware.js
 * @brief Multer configuration for saving uploaded files to disk.
 * @details Stores uploaded files in the `uploads` directory with unique names formatted as `<timestamp>-<hex>.bin`.
 */

const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + crypto.randomBytes(4).toString('hex');
        cb(null, uniqueSuffix + '.bin'); 
    }
});

const upload = multer({ storage });
module.exports = upload;