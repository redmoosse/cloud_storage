/**
 * @file folderController.js
 * @brief Controller for creating, viewing, renaming, deleting, and sharing folders.
 */

const prisma = require('../prisma');
const fsPromises = require('fs').promises;
const path = require('path');
const redisClient = require('../redisClient');

/**
 * @brief Creates a new folder in the user's storage.
 * @param {Object} req - HTTP request (body: name, parentId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const createFolder = async (req, res) => {
    try {
        const { name, parentId } = req.body;
        const folder = await prisma.folder.create({ data: { name, parentId: parentId || null, userId: req.user.id } });
        res.status(201).json(folder);
    } catch (error) { res.status(500).json({ message: 'Помилка створення папки' }); }
};

/**
 * @brief Returns the list of folders owned by the current user.
 * @param {Object} req - HTTP request (query: parentId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getFolders = async (req, res) => {
    try {
        let parentId = req.query.parentId;
        if (parentId === 'null' || parentId === 'undefined' || !parentId) parentId = null;

        if (!parentId) {
            const folders = await prisma.folder.findMany({ where: { userId: req.user.id, parentId: null }, orderBy: { createdAt: 'desc' } });
            return res.status(200).json(folders);
        }

        const parentFolder = await prisma.folder.findUnique({ where: { id: parentId } });
        if (!parentFolder) return res.status(404).json({ message: 'Папку не знайдено' });

        let hasAccess = parentFolder.userId === req.user.id;
        if (!hasAccess) {
            const shared = await prisma.sharedFolder.findFirst({ where: { folderId: parentId, userId: req.user.id } });
            if (shared) hasAccess = true;
        }
        if (!hasAccess) return res.status(403).json({ message: 'Немає доступу' });

        const folders = await prisma.folder.findMany({
            where: { parentId: parentId },
            include: { user: { select: { firstName: true, lastName: true, email: true, avatarUrl: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.status(200).json(folders);
    } catch (error) { res.status(500).json({ message: 'Помилка отримання папок' }); }
};

/**
 * @brief Renames a folder.
 * @param {Object} req - HTTP request (params: id, body: name).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const renameFolder = async (req, res) => {
    try {
        const { newName } = req.body;
        const folder = await prisma.folder.findUnique({ where: { id: req.params.id } });
        if (!folder) return res.status(404).json({ message: 'Папку не знайдено' });

        if (folder.userId !== req.user.id) {
            const shared = await prisma.sharedFolder.findFirst({ where: { folderId: folder.id, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Тільки власник або співавтор може перейменувати' });
        }

        await prisma.folder.update({ where: { id: folder.id }, data: { name: newName } });
        res.status(200).json({ message: 'Перейменовано' });
    } catch (error) { res.status(500).json({ message: 'Помилка' }); }
};

/**
 * @brief Recursively deletes a folder, its subfolders, and all contained files.
 * @param {Object} req - HTTP request (params: id).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const deleteFolder = async (req, res) => {
    try {
        const folder = await prisma.folder.findUnique({ where: { id: req.params.id } });
        if (!folder) return res.status(404).json({ message: 'Папку не знайдено' });

        if (folder.userId !== req.user.id) {
            const shared = await prisma.sharedFolder.findFirst({ where: { folderId: folder.id, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Тільки власник або співавтор може видалити' });
        }

        let allFiles = [];
        let totalSize = 0;

        const collectFiles = async (fId) => {
            const files = await prisma.file.findMany({ where: { folderId: fId } });
            allFiles = allFiles.concat(files);
            totalSize += files.reduce((acc, f) => acc + f.size, 0);

            const subfolders = await prisma.folder.findMany({ where: { parentId: fId } });
            for (const sub of subfolders) {
                await collectFiles(sub.id);
            }
        };

        await collectFiles(folder.id);

        for (const file of allFiles) {
            const filePath = path.join(__dirname, '../../uploads', file.storageKey);
            try {
                await fsPromises.unlink(filePath);
            } catch (e) {
                console.log(`[DELETE FOLDER] Файл відсутній на диску: ${filePath}`);
            }
        }

        if (totalSize > 0) {
            await prisma.user.update({
                where: { id: folder.userId },
                data: { storageUsed: { decrement: totalSize } }
            });
        }

        await prisma.folder.delete({ where: { id: folder.id } });

        await redisClient.del(`cache:/api/users/profile_${req.user.id}`);
        await redisClient.del(`cache:/api/folders?parentId=null_${req.user.id}`);
        if (folder.parentId) {
            await redisClient.del(`cache:/api/folders?parentId=${folder.parentId}_${req.user.id}`);
        }
        await redisClient.del(`cache:/api/folders/shared_${req.user.id}`);

        res.status(200).json({ message: 'Видалено' });
    } catch (error) {
        console.error('Помилка видалення папки:', error);
        res.status(500).json({ message: 'Помилка' });
    }
};

/**
 * @brief Shares a folder with a selected contact.
 * @param {Object} req - HTTP request (params: id, body: contactId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const shareFolderWithContact = async (req, res) => {
    try {
        const { contactId, role } = req.body;
        const folderId = req.params.id;

        const folder = await prisma.folder.findUnique({ where: { id: folderId } });
        if (!folder) return res.status(404).json({ message: 'Папку не знайдено' });

        if (contactId === folder.userId) return res.status(400).json({ message: 'Цей користувач є власником папки' });

        if (folder.userId !== req.user.id) {
            const shared = await prisma.sharedFolder.findFirst({ where: { folderId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Немає прав для поширення' });
        }

        const existing = await prisma.sharedFolder.findFirst({ where: { folderId, userId: contactId } });
        if (existing) {
            await prisma.sharedFolder.update({ where: { id: existing.id }, data: { role: role || 'VIEWER' } });
        } else {
            await prisma.sharedFolder.create({ data: { folderId, userId: contactId, role: role || 'VIEWER' } });
        }
        res.status(200).json({ message: 'Доступ надано' });
    } catch (error) { res.status(500).json({ message: 'Помилка надання доступу' }); }
};

/**
 * @brief Shares a folder with a user by their email address.
 * @param {Object} req - HTTP request (params: id, body: email).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const shareFolderWithEmail = async (req, res) => {
    try {
        const { email, role } = req.body;
        const folderId = req.params.id;

        const targetUser = await prisma.user.findUnique({ where: { email } });
        if (!targetUser) return res.status(404).json({ message: 'Користувача з таким email не знайдено' });
        if (targetUser.id === req.user.id) return res.status(400).json({ message: 'Не можна поділитися з собою' });

        const folder = await prisma.folder.findUnique({ where: { id: folderId } });
        if (!folder) return res.status(404).json({ message: 'Папку не знайдено' });

        if (targetUser.id === folder.userId) return res.status(400).json({ message: 'Цей користувач є власником папки' });

        if (folder.userId !== req.user.id) {
            const shared = await prisma.sharedFolder.findFirst({ where: { folderId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Немає прав' });
        }

        const existing = await prisma.sharedFolder.findFirst({ where: { folderId, userId: targetUser.id } });
        if (existing) {
            await prisma.sharedFolder.update({ where: { id: existing.id }, data: { role: role || 'VIEWER' } });
        } else {
            await prisma.sharedFolder.create({ data: { folderId, userId: targetUser.id, role: role || 'VIEWER' } });
        }
        res.status(200).json({ message: 'Доступ надано' });
    } catch (error) { res.status(500).json({ message: 'Помилка надання доступу' }); }
};

/**
 * @brief Returns the list of users who have access to the folder.
 * @param {Object} req - HTTP request (params: id).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getFolderAccessList = async (req, res) => {
    try {
        const shared = await prisma.sharedFolder.findMany({
            where: { folderId: req.params.id },
            include: { user: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true } } }
        });
        const users = shared.map(s => ({ ...s.user, role: s.role }));
        res.status(200).json(users);
    } catch (error) { res.status(500).json({ message: 'Помилка' }); }
};

/**
 * @brief Revokes a specific user's access to a folder.
 * @param {Object} req - HTTP request (params: id, userId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const revokeFolderAccess = async (req, res) => {
    try {
        const folderId = req.params.id;
        const targetUserId = req.params.userId;

        const folder = await prisma.folder.findUnique({ where: { id: folderId } });
        if (folder.userId !== req.user.id) {
            const shared = await prisma.sharedFolder.findFirst({ where: { folderId, userId: req.user.id, role: 'EDITOR' } });
            if (!shared) return res.status(403).json({ message: 'Немає прав для видалення користувачів' });
        }

        await prisma.sharedFolder.deleteMany({ where: { folderId, userId: targetUserId } });
        res.status(200).json({ message: 'Доступ закрито' });
    } catch (error) { res.status(500).json({ message: 'Помилка' }); }
};

/**
 * @brief Returns the list of folders shared with the current user.
 * @param {Object} req - HTTP request.
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getSharedFolders = async (req, res) => {
    try {
        const shared = await prisma.sharedFolder.findMany({
            where: { userId: req.user.id },
            include: { folder: { include: { user: true } } }
        });

        const formattedFolders = shared.filter(s => s.folder).map(s => {
            const owner = s.folder.user;
            return {
                ...s.folder,
                currentUserRole: s.role,
                sharedBy: owner ? `${owner.firstName} ${owner.lastName || ''} (${owner.email})` : 'Невідомий',
                user: owner
            };
        });
        res.status(200).json(formattedFolders);
    } catch (error) { res.status(500).json({ message: 'Помилка' }); }
};

module.exports = {
    createFolder, getFolders, renameFolder, deleteFolder,
    shareFolderWithContact, shareFolderWithEmail,
    getFolderAccessList, revokeFolderAccess, getSharedFolders
};