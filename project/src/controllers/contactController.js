/**
 * @file contactController.js
 * @brief Controller for searching users and managing contacts and friend requests.
 */

const prisma = require('../prisma');

/**
 * @brief Searches for users by email or name (excluding the current user).
 * @param {Object} req - HTTP request (query: query).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const searchUser = async (req, res) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ message: 'Введіть Email для пошуку' });

        if (email === req.user.email) {
            return res.status(400).json({ message: 'Ви не можете додати самі себе' });
        }

        const user = await prisma.user.findUnique({
            where: { email },
            select: { id: true, email: true, firstName: true, lastName: true, avatarUrl: true }
        });

        if (!user) return res.status(404).json({ message: 'Користувача з таким Email не знайдено' });

        res.status(200).json(user);
    } catch (error) {
        console.error('Помилка пошуку:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
};

/**
 * @brief Sends a request to add a user to contacts.
 * @param {Object} req - HTTP request (body: contactId).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const addContact = async (req, res) => {
    try {
        const { contactId } = req.body;
        const userId = req.user.id;

        const existingContact = await prisma.contact.findFirst({
            where: {
                OR: [
                    { userId: userId, contactId: contactId },
                    { userId: contactId, contactId: userId }
                ]
            }
        });

        if (existingContact) {
            return res.status(400).json({ message: 'Запит вже відправлено або ви намагаєтесь додати наявний контакт' });
        }

        const newContact = await prisma.contact.create({
            data: {
                userId: userId,
                contactId: contactId,
                status: 'PENDING'
            }
        });

        res.status(201).json({ message: 'Запит успішно відправлено!', contact: newContact });
    } catch (error) {
        console.error('Помилка додавання:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
};

/**
 * @brief Returns the list of confirmed contacts and incoming contact requests.
 * @param {Object} req - HTTP request.
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const getContacts = async (req, res) => {
    try {
        const userId = req.user.id;

        const acceptedContacts = await prisma.contact.findMany({
            where: {
                OR: [{ userId: userId }, { contactId: userId }],
                status: 'ACCEPTED'
            },
            include: {
                user: { select: { id: true, email: true, firstName: true, lastName: true, avatarUrl: true } },
                contact: { select: { id: true, email: true, firstName: true, lastName: true, avatarUrl: true } }
            }
        });

        const pendingRequests = await prisma.contact.findMany({
            where: { contactId: userId, status: 'PENDING' },
            include: {
                user: { 
                    select: { 
                        id: true, 
                        email: true, 
                        firstName: true, 
                        lastName: true, 
                        avatarUrl: true 
                    } 
                }
            }
        });

        const formattedContacts = acceptedContacts.map(c => 
            c.userId === userId ? c.contact : c.user
        );

        res.status(200).json({
            contacts: formattedContacts,
            requests: pendingRequests.map(r => ({ requestId: r.id, user: r.user }))
        });
    } catch (error) {
        console.error('Помилка отримання контактів:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
};

/**
 * @brief Accepts or declines an incoming contact request.
 * @param {Object} req - HTTP request (params: requestId, body: action).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const respondToRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const { action } = req.body;
        const userId = req.user.id;

        const request = await prisma.contact.findUnique({ where: { id: requestId } });

        if (!request || request.contactId !== userId) {
            return res.status(404).json({ message: 'Запит не знайдено' });
        }

        if (action === 'ACCEPT') {
            await prisma.contact.update({
                where: { id: requestId },
                data: { status: 'ACCEPTED' }
            });
            return res.status(200).json({ message: 'Запит прийнято' });
        } else if (action === 'REJECT') {
            await prisma.contact.delete({ where: { id: requestId } });
            return res.status(200).json({ message: 'Запит відхилено' });
        }

        res.status(400).json({ message: 'Невідома дія' });
    } catch (error) {
        console.error('Помилка відповіді на запит:', error);
        res.status(500).json({ message: 'Помилка сервера' });
    }
};
/**
 * @brief Removes a contact from the user's contact list.
 * @param {Object} req - HTTP request (params: id).
 * @param {Object} res - HTTP response.
 * @returns {Promise<void>}
 */
const deleteContact = async (req, res) => {
    try {
        const targetId = req.params.id;
        const myId = req.user.id;

        await prisma.contact.deleteMany({
            where: {
                OR: [
                    { userId: myId, contactId: targetId },
                    { userId: targetId, contactId: myId }
                ]
            }
        });
        res.status(200).json({ message: 'Контакт успішно видалено' });
    } catch (error) {
        console.error('Помилка видалення контакту:', error);
        res.status(500).json({ message: 'Помилка сервера при видаленні' });
    }
};
module.exports = { searchUser, addContact, getContacts, respondToRequest, deleteContact };