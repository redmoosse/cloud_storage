/**
 * @file authController.js
 * @brief Controller for user authentication, registration, email verification, and profile management.
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const sendEmail = require('./sendEmail');
const prisma = require('../prisma');
const redisClient = require('../redisClient');

const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const emailCooldowns = new Map();
const COOLDOWN_SECONDS = 60;

/**
 * @brief Checks the rate-limit cooldown for sending emails.
 * @param {string} email - User email address.
 * @param {Object} res - Express HTTP response object.
 * @returns {boolean} true if cooldown is active (429 response already sent), otherwise false.
 */
const checkCooldown = (email, res) => {
    const lastSent = emailCooldowns.get(email);
    if (lastSent && (Date.now() - lastSent < COOLDOWN_SECONDS * 1000)) {
        const timeLeft = Math.ceil((COOLDOWN_SECONDS * 1000 - (Date.now() - lastSent)) / 1000);
        res.status(429).json({ message: `Зачекайте ${timeLeft} сек. перед повторною відправкою!` });
        return true;
    }
    return false;
};

/**
 * @brief Registers a new user and sends a verification code to their email.
 * @param {Object} req - HTTP request (body: email, password, name).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const register = async (req, res) => {
    try {
        const { email, password, firstName, lastName, dob } = req.body;
        if (checkCooldown(email, res)) return;

        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            if (!existingUser.isEmailVerified) await prisma.user.delete({ where: { email } });
            else return res.status(400).json({ message: 'Email вже використовується' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const code = Math.floor(100000 + Math.random() * 900000).toString();

        const newUser = await prisma.user.create({
            data: {
                email,
                password: hashedPassword,
                firstName,
                lastName: lastName
                    || null, dob: dob
                        ? new Date(dob)
                        : null,
                isEmailVerified: false,
                verifyToken: code
            }
        });

        emailCooldowns.set(email, Date.now());
        await sendEmail(email, 'Код підтвердження CloudStorage', `<h2>Ваш код підтвердження: <b style="color: #4f46e5; font-size: 24px;">${code}</b></h2>`);

        res.status(201).json({
            message: 'Код надіслано',
            email: newUser.email,
            code: process.env.NODE_ENV === 'development' ? code : undefined
        });
    } catch (error) { res.status(500).json({ message: 'Помилка реєстрації' }); }
};

/**
 * @brief Logs in a user with email and password and returns a JWT token.
 * @param {Object} req - HTTP request (body: email, password).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return res.status(400).json({ message: 'Неправильний email або пароль' });

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) return res.status(400).json({ message: 'Неправильний email або пароль' });

        if (!user.isEmailVerified) {
            return res.status(403).json({ message: 'Email не підтверджено!' });
        }

        const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '24h' });
        res.status(200).json({ token, user: { id: user.id, email: user.email } });
    } catch (error) {
        console.error('Помилка логіну:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
};

/**
 * @brief Verifies a user's email using a 6-digit verification code.
 * @param {Object} req - HTTP request (body: email, code).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const verifyEmailCode = async (req, res) => {
    try {
        const { email, code } = req.body;
        const user = await prisma.user.findUnique({ where: { email } });

        if (!user || String(user.verifyToken).trim() !== String(code).trim()) {
            return res.status(400).json({ message: 'Невірний код підтвердження' });
        }

        const updatedUser = await prisma.user.update({
            where: { id: user.id, email: email },
            data: { isEmailVerified: true, verifyToken: null }
        });

        const token = jwt.sign({
            id: user.id, email: user.email
        }, process.env.JWT_SECRET, { expiresIn: '24h' });
        delete updatedUser.password;

        emailCooldowns.delete(email);

        await redisClient.del(`cache:/api/users/profile_${user.id}`);

        res.status(200).json({ token, user: updatedUser, message: 'Email підтверджено!' });
    } catch (error) { res.status(500).json({ message: 'Помилка підтвердження' }); }
};

/**
 * @brief Resends the verification code to the authenticated user's email.
 * @param {Object} req - HTTP request.
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const resendVerification = async (req, res) => {
    try {
        const email = req.body.email || (await prisma.user.findUnique({ where: { id: req.user.id } })).email;
        if (checkCooldown(email, res)) return;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return res.status(404).json({ message: 'Користувача не знайдено' });
        if (user.isEmailVerified) return res.status(400).json({ message: 'Email вже підтверджено' });

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        await prisma.user.update({ where: { id: user.id }, data: { verifyToken: code } });
        emailCooldowns.set(email, Date.now());
        await sendEmail(email, 'Новий код підтвердження', `<h2>Ваш новий код: <b style="color: #4f46e5; font-size: 24px;">${code}</b></h2>`);
        res.status(200).json({ message: 'Новий код надіслано!' });
    } catch (error) { res.status(500).json({ message: 'Помилка відправки листа' }); }
};

/**
 * @brief Sends a confirmation code to a new email address for email change.
 * @param {Object} req - HTTP request (body: newEmail).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const requestEmailChange = async (req, res) => {
    try {
        const { newEmail } = req.body;
        if (checkCooldown(newEmail, res)) return;

        const existing = await prisma.user.findUnique({ where: { email: newEmail } });
        if (existing) return res.status(400).json({ message: 'Цей email вже зайнятий' });

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        await prisma.user.update({ where: { id: req.user.id }, data: { verifyToken: code } });
        emailCooldowns.set(newEmail, Date.now());
        await sendEmail(newEmail, 'Підтвердження нової пошти', `<h2>Ваш код підтвердження: <b style="color: #4f46e5; font-size: 24px;">${code}</b></h2>`);
        res.status(200).json({ message: 'Код надіслано на нову пошту' });
    } catch (err) { res.status(500).json({ message: 'Помилка' }); }
};

/**
 * @brief Confirms the email address change using the verification code.
 * @param {Object} req - HTTP request (body: code).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const confirmEmailChange = async (req, res) => {
    try {
        const { newEmail, code } = req.body;
        const user = await prisma.user.findUnique({ where: { id: req.user.id } });

        if (!user || String(user.verifyToken).trim() !== String(code).trim()) return res.status(400).json({ message: 'Невірний код' });

        const updatedUser = await prisma.user.update({
            where: { id: req.user.id },
            data: { email: newEmail, isEmailVerified: true, verifyToken: null }
        });
        delete updatedUser.password;
        emailCooldowns.delete(newEmail);

        await redisClient.del(`cache:/api/users/profile_${req.user.id}`);

        res.status(200).json({ message: 'Пошту успішно змінено!', user: updatedUser });
    } catch (err) { res.status(500).json({ message: 'Помилка' }); }
};

/**
 * @brief Sends a password reset code to the user's email.
 * @param {Object} req - HTTP request (body: email).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const requestPasswordReset = async (req, res) => {
    try {
        const { email } = req.body;
        if (checkCooldown(email, res)) return;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return res.status(404).json({ message: 'Користувача з таким email не знайдено' });

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        await prisma.user.update({ where: { id: user.id }, data: { verifyToken: code } });

        emailCooldowns.set(email, Date.now());
        await sendEmail(email, 'Скидання пароля CloudStorage', `<h2>Ваш код для скидання пароля: <b style="color: #4f46e5; font-size: 24px;">${code}</b></h2><p>Якщо це були не ви, просто проігноруйте цей лист.</p>`);
        res.status(200).json({ message: 'Код для скидання надіслано на пошту' });
    } catch (err) { res.status(500).json({ message: 'Помилка відправки коду' }); }
};

/**
 * @brief Sets a new password for the user after verifying the reset code.
 * @param {Object} req - HTTP request (body: email, code, newPassword).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const resetPassword = async (req, res) => {
    try {
        const { email, code, newPassword } = req.body;
        const user = await prisma.user.findUnique({ where: { email } });

        if (!user || String(user.verifyToken).trim() !== String(code).trim()) {
            return res.status(400).json({ message: 'Невірний код підтвердження' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await prisma.user.update({ where: { id: user.id }, data: { password: hashedPassword, verifyToken: null } });

        emailCooldowns.delete(email);
        res.status(200).json({ message: 'Пароль змінено!' });
    } catch (err) { res.status(500).json({ message: 'Помилка зміни пароля' }); }
};

/**
 * @brief Updates the user's name, avatar, or profile settings and invalidates cache.
 * @param {Object} req - HTTP request (body: name, avatar).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const updateProfile = async (req, res) => {
    try {
        const { firstName, lastName, dob, currentPassword, password, avatarUrl } = req.body;
        let updateData = {};

        if (firstName !== undefined) updateData.firstName = firstName;
        if (lastName !== undefined) updateData.lastName = lastName;
        if (dob !== undefined) updateData.dob = dob ? new Date(dob) : null;
        if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;

        if (currentPassword && password) {
            const user = await prisma.user.findUnique({ where: { id: req.user.id } });
            const isMatch = await bcrypt.compare(currentPassword, user.password);
            if (!isMatch) return res.status(400).json({ message: 'Невірний пароль!' });
            updateData.password = await bcrypt.hash(password, 10);
        }

        if (Object.keys(updateData).length === 0) return res.status(400).json({ message: 'Немає даних для оновлення' });

        const updatedUser = await prisma.user.update({ where: { id: req.user.id }, data: updateData });

        await redisClient.del(`cache:/api/users/profile_${req.user.id}`);

        delete updatedUser.password;
        res.status(200).json(updatedUser);
    } catch (error) {
        console.error("Помилка оновлення профілю:", error);
        res.status(500).json({ message: 'Внутрішня помилка сервера при оновленні' });
    }
};

/**
 * @brief Returns the current user's profile data and storage usage statistics.
 * @param {Object} req - HTTP request.
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getProfile = async (req, res) => {
    try {
        const userId = req.user.id;

        let user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                dob: true,
                avatarUrl: true,
                storageUsed: true,
                isEmailVerified: true
            }
        });

        if (!user) return res.status(404).json({ message: 'Користувача не знайдено' });

        const allUserFiles = await prisma.file.findMany({
            where: { userId: userId },
            select: { size: true }
        });

        const realStorageUsed = allUserFiles.reduce((sum, file) => sum + Number(file.size || 0), 0);

        if (Number(user.storageUsed) !== realStorageUsed) {
            console.log(`-${user.email} -> ${user.storageUsed} -> ${realStorageUsed}`);

            await prisma.user.update({
                where: { id: userId },
                data: { storageUsed: realStorageUsed }
            });
            user.storageUsed = realStorageUsed;
        }

        res.status(200).json(user);
    } catch (error) {
        console.error('Помилка отримання профілю:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
};

/**
 * @brief Authenticates or registers a user via Google OAuth2.
 * @param {Object} req - HTTP request (body: token).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const googleAuth = async (req, res) => {
    try {
        const { credential } = req.body;
        const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
        const { email, given_name, family_name, picture } = ticket.getPayload();

        let user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
            const randomPassword = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);
            user = await prisma.user.create({
                data: { email, firstName: given_name || 'Google User', lastName: family_name || '', password: randomPassword, isEmailVerified: true, avatarUrl: picture, dob: null }
            });
        }

        const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '24h' });
        return res.status(200).json({ token, user });
    } catch (error) {
        console.error("ПОМИЛКА GOOGLE AUTH:", error);
        res.status(500).json({ message: "Помилка сервера при авторизації через Google" });
    }
};

/**
 * @brief Permanently deletes the user's account and all their files from disk.
 * @param {Object} req - HTTP request.
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const deleteAccount = async (req, res) => {
    try {
        const { confirmationWord } = req.body;
        if (confirmationWord !== 'ВИДАЛИТИ') return res.status(400).json({ message: 'Введіть слово ВИДАЛИТИ для підтвердження' });

        const user = await prisma.user.findUnique({ where: { id: req.user.id } });
        if (!user) return res.status(404).json({ message: 'Користувача не знайдено' });

        const userFiles = await prisma.file.findMany({ where: { userId: req.user.id } });

        for (const file of userFiles) {
            try {
                if (file.storageKey) {
                    const filePath = path.join(__dirname, '../../uploads', file.storageKey);
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                }
            } catch (err) { console.error(`Помилка видалення файлу:`, err); }
        }

        await prisma.user.delete({ where: { id: req.user.id } });
        await redisClient.del(`cache:/api/users/profile_${req.user.id}`);

        res.status(200).json({ message: 'Акаунт успішно видалено' });
    } catch (error) {
        console.error("Помилка видалення акаунта:", error);
        res.status(500).json({ message: 'Помилка сервера при видаленні' });
    }
};

module.exports = {
    register, login, getProfile, updateProfile,
    verifyEmailCode, resetPassword, requestPasswordReset,
    resendVerification, requestEmailChange, confirmEmailChange,
    googleAuth, deleteAccount
};