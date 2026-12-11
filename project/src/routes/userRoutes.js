/**
 * @file userRoutes.js
 * @brief Express routes for authentication, registration, verification, and profile management.
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const cacheMiddleware = require('../middlewares/cacheMiddleware');

const { 
    register,
    login,
    getProfile, 
    updateProfile, 
    resendVerification, googleAuth, requestPasswordReset, 
    resetPassword,
    verifyEmailCode, requestEmailChange, confirmEmailChange, deleteAccount
} = require('../controllers/authController');


router.post('/register', register);
router.post('/login', login);
router.post('/google', googleAuth);
router.post('/forgot-password', requestPasswordReset);
router.post('/reset-password', resetPassword);
router.post('/request-email-change', authMiddleware, requestEmailChange);
router.post('/verify-code', verifyEmailCode);
router.post('/resend-verification', authMiddleware, resendVerification);
router.post('/confirm-email-change', authMiddleware, confirmEmailChange);

router.delete('/profile', authMiddleware, deleteAccount);

router.get('/profile', authMiddleware, cacheMiddleware(3600), getProfile);

router.put('/profile', authMiddleware, updateProfile);



module.exports = router;