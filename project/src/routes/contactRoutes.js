/**
 * @file contactRoutes.js
 * @brief Express routes for managing user contacts.
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const { searchUser, addContact, getContacts, respondToRequest, deleteContact } = require('../controllers/contactController');

router.use(authMiddleware);

router.get('/search', searchUser);
router.get('/', getContacts);

router.post('/add', addContact);

router.put('/request/:requestId', respondToRequest);

router.delete('/:id', deleteContact);

module.exports = router;