/**
 * @file sendEmail.js
 * @brief Utility for sending emails via Gmail SMTP (Nodemailer).
 */

const nodemailer = require('nodemailer');

/**
 * @brief Sends an email to a user.
 * @param {string} to - Recipient email address.
 * @param {string} subject - Email subject.
 * @param {string} html - HTML body of the email.
 * @returns {Promise<void>}
 */
const sendEmail = async (to, subject, html) => {
    try {
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        await transporter.sendMail({
            from: `"CloudStorage" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            html
        });
        console.log(`Лист успішно надіслано на ${to}`);
    } catch (error) {
        console.error("Помилка відправки листа:", error);
        throw error;
    }
};

module.exports = sendEmail;