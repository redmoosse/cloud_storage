/**
 * @file fileController.js
 * @brief Controller for uploading, encrypting, downloading, organizing, and sharing files.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const prisma = require('../prisma');
const redisClient = require('../redisClient');
const MAX_STORAGE = process.env.MAX_STORAGE;
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;

/**
 * @brief Uploads a file, encrypts it (AES-256-CBC), and saves metadata to the database.
 * @param {Object} req - HTTP request (file from Multer, body: folderId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const uploadFile = async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'Файл не знайдено' });

        const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
        const userId = req.user.id;
        const fileSize = req.file.size;
        const user = await prisma.user.findUnique({ where: { id: userId } });

        const fsPromises = require('fs').promises;

        if (user.storageUsed + fileSize > MAX_STORAGE) {
            await fsPromises.unlink(req.file.path).catch(() => { });
            return res.status(400).json({ message: 'Перевищено ліміт сховища (1 ГБ)' });
        }

        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);

        const plainTextPath = req.file.path;
        const encryptedFilename = req.file.filename + '.enc';
        const encryptedPath = path.join(__dirname, '../../uploads', encryptedFilename);

        const input = fs.createReadStream(plainTextPath);
        const output = fs.createWriteStream(encryptedPath);

        await new Promise((resolve, reject) => {
            input.pipe(cipher).pipe(output)
                .on('finish', resolve)
                .on('error', reject);
        });

        await fsPromises.unlink(plainTextPath).catch(err => console.log('Помилка видалення тимчасового файлу:', err));

        const newFile = await prisma.file.create({
            data: {
                originalName: originalName,
                storageKey: encryptedFilename,
                size: fileSize,
                mimeType: req.file.mimetype,
                userId: userId,
                iv: iv.toString('hex'),
                folderId: req.body.folderId && req.body.folderId !== 'null' ? req.body.folderId : null
            }
        });

        await prisma.user.update({
            where: { id: userId },
            data: { storageUsed: { increment: fileSize } }
        });

        await redisClient.del(`cache:/api/users/profile_${req.user.id}`);
        await redisClient.del(`cache:/api/files_${req.user.id}`);
        await redisClient.del(`cache:/api/files?folderId=null_${req.user.id}`);
        if (req.body.folderId && req.body.folderId !== 'null') {
            await redisClient.del(`cache:/api/files?folderId=${req.body.folderId}_${req.user.id}`);
        }

        res.status(201).json(newFile);
    } catch (error) {
        console.error('Помилка завантаження:', error);
        if (req.file && req.file.path) {
            require('fs').promises.unlink(req.file.path).catch(() => { });
        }
        res.status(500).json({ message: 'Помилка сервера' });
    }
};

/**
 * @brief Decrypts and serves a file for download or preview.
 * @param {Object} req - HTTP request (params: id).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const downloadFile = async (req, res) => {
    try {
        const fileId = req.params.id;
        const file = await prisma.file.findUnique({ where: { id: fileId } });
        if (!file) return res.status(404).json({ message: 'Файл не знайдено' });

        let hasAccess = false;

        if (file.userId === req.user.id) {
            hasAccess = true;
        } else if (file.isPublic) {
            hasAccess = true;
        } else {
            const sharedFile = await prisma.sharedFile.findFirst({ where: { fileId: file.id, userId: req.user.id } });
            if (sharedFile) {
                hasAccess = true;
            } else if (file.folderId) {
                const folder = await prisma.folder.findUnique({ where: { id: file.folderId } });

                if (folder && folder.userId === req.user.id) {
                    hasAccess = true;
                } else {
                    const sharedFolder = await prisma.sharedFolder.findFirst({ where: { folderId: file.folderId, userId: req.user.id } });
                    if (sharedFolder) hasAccess = true;
                }
            }
        }

        if (!hasAccess) return res.status(403).json({ message: 'Немає доступу до файлу' });

        /**
 * @file fileController.js
 * @brief Controller for uploading, encrypting, downloading, organizing, and sharing files.
 */

const fs = require('fs');
        const path = require('path');
        const crypto = require('crypto');

        const filePath = path.join(__dirname, '../../uploads', file.storageKey);
        if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'Файл відсутній на диску сервера' });

        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(process.env.ENCRYPTION_KEY), Buffer.from(file.iv, 'hex'));
        const input = fs.createReadStream(filePath);

        const disposition = req.query.inline === 'true' ? 'inline' : 'attachment';
        res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(file.originalName)}"`);
        res.setHeader('Content-Type', file.mimeType);
        input.pipe(decipher).pipe(res);
    } catch (error) {
        res.status(500).json({ message: 'Помилка завантаження' });
    }
};

/**
 * @brief Returns the list of the current user's files (optionally filtered by folder).
 * @param {Object} req - HTTP request (query: folderId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getMyFiles = async (req, res) => {
    try {
        let folderId = req.query.folderId;
        if (folderId === 'null' || folderId === 'undefined' || !folderId) folderId = null;

        if (!folderId) {
            const files = await prisma.file.findMany({
                where: { userId: req.user.id, folderId: null },
                orderBy: { createdAt: 'desc' }
            });
            return res.status(200).json(files);
        }

        const folder = await prisma.folder.findUnique({ where: { id: folderId } });
        if (!folder) return res.status(404).json({ message: 'Папку не знайдено' });

        let hasAccess = false;
        if (folder.userId === req.user.id) {
            hasAccess = true;
        } else {
            const shared = await prisma.sharedFolder.findFirst({
                where: { folderId: folderId, userId: req.user.id }
            });
            if (shared) hasAccess = true;
        }

        if (!hasAccess) return res.status(403).json({ message: 'Немає доступу до цієї папки' });

        const files = await prisma.file.findMany({
            where: { folderId: folderId },
            include: { user: { select: { firstName: true, lastName: true, email: true, avatarUrl: true } } },
            orderBy: { createdAt: 'desc' }
        });

        res.status(200).json(files);
    } catch (error) {
        res.status(500).json({ message: 'Помилка сервера' });
    }
};

/**
 * @brief Deletes a file from disk and from the database.
 * @param {Object} req - HTTP request (params: id).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const deleteFile = async (req, res) => {
    try {
        const fileId = req.params.id;
        const file = await prisma.file.findUnique({ where: { id: fileId } });
        if (!file) return res.status(404).json({ message: 'Не знайдено' });

        if (file.userId !== req.user.id) {
            const shared = await prisma.sharedFile.findFirst({ where: { fileId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Тільки автор або співавтор можуть видаляти' });
        }

        const fsPromises = require('fs').promises;
        const path = require('path');
        const filePath = path.join(__dirname, '../../uploads', file.storageKey);

        try {
            await fsPromises.unlink(filePath);
        } catch (e) {
            console.log(`[DELETE] Файл вже відсутній на диску: ${filePath}`);
        }

        await prisma.sharedFile.deleteMany({ where: { fileId: fileId } });
        await prisma.file.delete({ where: { id: fileId } });

        await prisma.user.update({
            where: { id: file.userId },
            data: { storageUsed: { decrement: file.size } }
        });

        await redisClient.del(`cache:/api/users/profile_${req.user.id}`);
        await redisClient.del(`cache:/api/files?folderId=null_${req.user.id}`);

        if (file.folderId) {
            await redisClient.del(`cache:/api/files?folderId=${file.folderId}_${req.user.id}`);
        }
        await redisClient.del(`cache:/api/files/shared_${req.user.id}`);
        res.status(200).json({ message: 'Видалено' });
    } catch (error) {
        res.status(500).json({ message: 'Помилка видалення' });
    }
};

/**
 * @brief Enables or disables a public link for accessing a file.
 * @param {Object} req - HTTP request (params: id).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const togglePublicLink = async (req, res) => {
    try {
        const fileId = req.params.id;
        const file = await prisma.file.findUnique({ where: { id: fileId } });
        if (!file) return res.status(404).json({ message: 'Файл не знайдено' });

        if (file.userId !== req.user.id) {
            const shared = await prisma.sharedFile.findFirst({ where: { fileId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Тільки автор або співавтор можуть створювати посилання' });
        }

        const isPublicNow = !file.isPublic;
        const publicToken = isPublicNow ? crypto.randomBytes(16).toString('hex') : null;

        await prisma.file.update({
            where: { id: fileId },
            data: { isPublic: isPublicNow, publicToken: publicToken }
        });

        res.status(200).json({ isPublic: isPublicNow, publicToken });
    } catch (error) { res.status(500).json({ message: 'Помилка' }); }
};

/**
 * @brief Allows downloading a file via a public token without authentication.
 * @param {Object} req - HTTP request (params: token).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const downloadPublicFile = async (req, res) => {
    try {
        const { token } = req.params;
        const file = await prisma.file.findUnique({ where: { publicToken: token } });

        if (!file || !file.isPublic) return res.status(404).json({ message: 'Посилання недійсне або доступ закрито' });

        const encryptedPath = path.join(__dirname, '../../uploads', file.storageKey);
        if (!fs.existsSync(encryptedPath)) return res.status(404).json({ message: 'Файл фізично не знайдено' });

        const iv = Buffer.from(file.iv, 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);

        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.originalName)}"`);
        res.setHeader('Content-Type', file.mimeType);

        const input = fs.createReadStream(encryptedPath);
        input.pipe(decipher).pipe(res);
    } catch (error) { res.status(500).json({ message: 'Помилка завантаження' }); }
};

/**
 * @brief Returns the list of files shared with the current user.
 * @param {Object} req - HTTP request.
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getSharedFiles = async (req, res) => {
    try {
        if (!req.user || !req.user.id) return res.status(401).json({ message: 'Не авторизовано' });
        const shared = await prisma.sharedFile.findMany({
            where: { userId: req.user.id },
            include: { file: { include: { user: true } } }
        });

        const formattedFiles = shared.filter(s => s.file && s.file.user).map(s => ({
            ...s.file,
            currentUserRole: s.role,
            sharedBy: `${s.file.user.firstName} ${s.file.user.lastName || ''}`.trim() + ` (${s.file.user.email})`,
            user: s.file.user
        }));
        res.status(200).json(formattedFiles);
    } catch (error) { res.status(500).json({ message: 'Помилка' }); }
};

/**
 * @brief Returns public metadata for a file by its public token.
 * @param {Object} req - HTTP request (params: token).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getPublicFileInfo = async (req, res) => {
    try {
        const file = await prisma.file.findUnique({
            where: { publicToken: req.params.token },
            include: { user: { select: { firstName: true, lastName: true, email: true, avatarUrl: true } } }
        });
        if (!file || !file.isPublic) return res.status(404).json({ message: 'Посилання недійсне або доступ закрито' });
        res.status(200).json({
            id: file.id, originalName: file.originalName, mimeType: file.mimeType,
            size: file.size, createdAt: file.createdAt, user: file.user
        });
    } catch (error) { res.status(500).json({ message: 'Помилка' }); }
};

/**
 * @brief Saves a public file into the authenticated user's own storage.
 * @param {Object} req - HTTP request (params: token, body: folderId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const savePublicFile = async (req, res) => {
    try {
        const { token } = req.params;
        const userId = req.user.id;

        const sourceFile = await prisma.file.findUnique({ where: { publicToken: token } });
        if (!sourceFile || !sourceFile.isPublic) return res.status(404).json({ message: 'Файл недоступний' });

        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user.storageUsed + sourceFile.size > MAX_STORAGE) return res.status(400).json({ message: 'Недостатньо місця' });

        const sourcePath = path.join(__dirname, '../../uploads', sourceFile.storageKey);
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), Buffer.from(sourceFile.iv, 'hex'));

        const newIv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), newIv);
        const newFilename = crypto.randomBytes(16).toString('hex') + '.enc';
        const destPath = path.join(__dirname, '../../uploads', newFilename);

        const input = fs.createReadStream(sourcePath);
        const output = fs.createWriteStream(destPath);

        await new Promise((resolve, reject) => {
            input.pipe(decipher).pipe(cipher).pipe(output).on('finish', resolve).on('error', reject);
        });

        await prisma.file.create({
            data: {
                originalName: sourceFile.originalName, storageKey: newFilename,
                size: sourceFile.size, mimeType: sourceFile.mimeType,
                userId: userId, iv: newIv.toString('hex')
            }
        });

        await prisma.user.update({ where: { id: userId }, data: { storageUsed: user.storageUsed + sourceFile.size } });

        res.status(200).json({ message: 'Файл збережено у ваше сховище!' });
    } catch (error) { res.status(500).json({ message: 'Помилка збереження' }); }
};

/**
 * @brief Returns the list of users who have access to the specified file.
 * @param {Object} req - HTTP request (params: id).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getFileAccessList = async (req, res) => {
    try {
        const shared = await prisma.sharedFile.findMany({
            where: { fileId: req.params.id },
            include: { user: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true } } }
        });
        const users = shared.map(s => ({ ...s.user, role: s.role })); // Передаємо роль до списку
        res.status(200).json(users);
    } catch (error) { res.status(500).json({ message: 'Помилка' }); }
};


/**
 * @brief Shares a file with a selected contact.
 * @param {Object} req - HTTP request (params: id, body: contactId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const shareWithContact = async (req, res) => {
    try {
        const { contactId, role } = req.body;
        const fileId = req.params.id;

        const file = await prisma.file.findUnique({ where: { id: fileId } });
        if (!file) return res.status(404).json({ message: 'Файл не знайдено' });

        if (contactId === file.userId) return res.status(400).json({ message: 'Цей користувач є власником файлу' });

        if (file.userId !== req.user.id) {
            const shared = await prisma.sharedFile.findFirst({ where: { fileId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Немає прав для поширення' });
        }

        const existing = await prisma.sharedFile.findFirst({ where: { fileId, userId: contactId } });
        if (existing) {
            await prisma.sharedFile.update({ where: { id: existing.id }, data: { role: role || 'VIEWER' } });
        } else {
            await prisma.sharedFile.create({ data: { fileId, userId: contactId, role: role || 'VIEWER' } });
        }

        await redisClient.del(`cache:/api/files/shared_${contactId}`);
        await redisClient.del(`cache:/api/files/${fileId}/access_${req.user.id}`);

        res.status(200).json({ message: 'Надано доступ' });
    } catch (error) {
        console.error('Помилка shareWithContact:', error);
        res.status(500).json({ message: 'Помилка' });
    }
};

/**
 * @brief Shares a file with a user by their email address.
 * @param {Object} req - HTTP request (params: id, body: email).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const shareWithEmail = async (req, res) => {
    try {
        const { email, role } = req.body;
        const fileId = req.params.id;

        const targetUser = await prisma.user.findUnique({ where: { email } });
        if (!targetUser) return res.status(404).json({ message: 'Користувача не знайдено' });

        const file = await prisma.file.findUnique({ where: { id: fileId } });
        if (!file) return res.status(404).json({ message: 'Файл не знайдено' });

        if (targetUser.id === file.userId) return res.status(400).json({ message: 'Цей користувач є власником файлу' });

        if (file.userId !== req.user.id) {
            const shared = await prisma.sharedFile.findFirst({ where: { fileId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Немає прав для поширення' });
        }

        const existing = await prisma.sharedFile.findFirst({ where: { fileId, userId: targetUser.id } });
        if (existing) {
            await prisma.sharedFile.update({ where: { id: existing.id }, data: { role: role || 'VIEWER' } });
        } else {
            await prisma.sharedFile.create({ data: { fileId, userId: targetUser.id, role: role || 'VIEWER' } });
        }

        await redisClient.del(`cache:/api/files/shared_${targetUser.id}`);
        await redisClient.del(`cache:/api/files/${fileId}/access_${req.user.id}`);

        res.status(200).json({ message: 'Надано доступ' });
    } catch (error) {
        console.error('Помилка shareWithEmail:', error);
        res.status(500).json({ message: 'Помилка' });
    }
};

/**
 * @brief Revokes a specific user's access to a file.
 * @param {Object} req - HTTP request (params: id, userId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const revokeAccess = async (req, res) => {
    try {
        const fileId = req.params.id;
        const targetUserId = req.params.userId;

        const file = await prisma.file.findUnique({ where: { id: fileId } });
        if (!file) return res.status(404).json({ message: 'Файл не знайдено' });

        if (file.userId !== req.user.id) {
            const shared = await prisma.sharedFile.findFirst({ where: { fileId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Немає прав для видалення користувачів' });
        }

        await prisma.sharedFile.deleteMany({
            where: { fileId: fileId, userId: targetUserId }
        });

        await redisClient.del(`cache:/api/files/shared_${targetUserId}`);
        await redisClient.del(`cache:/api/files/${fileId}/access_${req.user.id}`);

        res.status(200).json({ message: 'Доступ закрито' });
    } catch (error) {
        console.error('Помилка revokeAccess:', error);
        res.status(500).json({ message: 'Помилка' });
    }
};

/**
 * @brief Renames a file in the database.
 * @param {Object} req - HTTP request (params: id, body: newName).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const renameFile = async (req, res) => {
    try {
        const fileId = req.params.id;
        const { newName } = req.body;

        const file = await prisma.file.findUnique({ where: { id: fileId } });
        if (!file) return res.status(404).json({ message: 'Файл не знайдено' });

        // Перевірка прав
        if (file.userId !== req.user.id) {
            const shared = await prisma.sharedFile.findFirst({ where: { fileId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Тільки автор або співавтор може перейменувати' });
        }

        const oldExtension = file.originalName.split('.').pop();
        const finalName = newName.includes('.') ? newName : `${newName}.${oldExtension}`;

        await prisma.file.update({ where: { id: fileId }, data: { originalName: finalName } });
        res.status(200).json({ message: 'Перейменовано успішно', originalName: finalName });
    } catch (error) { res.status(500).json({ message: 'Помилка перейменування' }); }
};

/**
 * @brief Moves a file to another folder or to the storage root.
 * @param {Object} req - HTTP request (params: id, body: folderId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const moveFile = async (req, res) => {
    try {
        const fileId = req.params.id;
        const { folderId } = req.body;

        const file = await prisma.file.findFirst({ where: { id: fileId, userId: req.user.id } });
        if (!file) return res.status(404).json({ message: 'Файл не знайдено' });

        await prisma.file.update({
            where: { id: fileId },
            data: { folderId: folderId || null }
        });

        await redisClient.del(`cache:/api/files?folderId=null_${req.user.id}`);
        await redisClient.del(`cache:/api/files_${req.user.id}`);
        if (file.folderId) {
            await redisClient.del(`cache:/api/files?folderId=${file.folderId}_${req.user.id}`);
        }
        if (folderId && folderId !== 'null') {
            await redisClient.del(`cache:/api/files?folderId=${folderId}_${req.user.id}`);
        }

        res.status(200).json({ message: 'Файл переміщено' });
    } catch (error) {
        res.status(500).json({ message: 'Помилка переміщення' });
    }
};

/**
 * @brief Archives and streams multiple selected files as a ZIP archive.
 * @param {Object} req - HTTP request (body: fileIds).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const downloadBulkFiles = async (req, res) => {
    try {
        const { fileIds } = req.body;
        if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
            return res.status(400).json({ message: 'Не вибрано файли для завантаження' });
        }

        const files = await prisma.file.findMany({
            where: { id: { in: fileIds } }
        });

        if (files.length === 0) {
            return res.status(404).json({ message: 'Файли не знайдено' });
        }

        const validFiles = [];
        for (const file of files) {
            let hasAccess = false;
            if (file.userId === req.user.id || file.isPublic) {
                hasAccess = true;
            } else {
                const sharedFile = await prisma.sharedFile.findFirst({ where: { fileId: file.id, userId: req.user.id } });
                if (sharedFile) {
                    hasAccess = true;
                } else if (file.folderId) {
                    const folder = await prisma.folder.findUnique({ where: { id: file.folderId } });
                    if (folder && folder.userId === req.user.id) {
                        hasAccess = true;
                    } else {
                        const sharedFolder = await prisma.sharedFolder.findFirst({ where: { folderId: file.folderId, userId: req.user.id } });
                        if (sharedFolder) hasAccess = true;
                    }
                }
            }

            if (hasAccess) validFiles.push(file);
        }

        if (validFiles.length === 0) {
            return res.status(403).json({ message: 'Немає доступу до обраних файлів' });
        }

        /**
 * @file fileController.js
 * @brief Controller for uploading, encrypting, downloading, organizing, and sharing files.
 */

const fs = require('fs');
        const path = require('path');
        const crypto = require('crypto');
        const archiver = require('archiver');

        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="archive.zip"');

        const archive = new archiver.ZipArchive({
            zlib: { level: 9 }
        });

        archive.on('error', function (err) {
            console.error('Помилка архівації:', err);
            if (!res.headersSent) res.status(500).end();
        });

        archive.pipe(res);

        for (const file of validFiles) {
            const filePath = path.join(__dirname, '../../uploads', file.storageKey);
            if (fs.existsSync(filePath)) {
                const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(process.env.ENCRYPTION_KEY), Buffer.from(file.iv, 'hex'));
                const input = fs.createReadStream(filePath);
                archive.append(input.pipe(decipher), { name: file.originalName });
            }
        }

        await archive.finalize();
    } catch (error) {
        console.error('Помилка масового завантаження:', error);
        if (!res.headersSent) {
            res.status(500).json({ message: 'Помилка масового завантаження' });
        }
    }
};

module.exports = {
    uploadFile, getMyFiles, deleteFile, downloadFile,
    shareWithContact, togglePublicLink, downloadPublicFile,
    getSharedFiles, getPublicFileInfo, savePublicFile,
    getFileAccessList, shareWithEmail, revokeAccess,
    renameFile, moveFile, downloadBulkFiles
};