/**
 * @file app.js
 * @brief Main entry point for initializing and starting the CloudStorage Express server.
 * @details Configures CORS, JSON/URL-encoded body parsing, and mounts routes
 *          and controllers for authentication, user profiles, files, folders, and contacts.
 */

const express = require('express');
const cors = require('cors');
require('dotenv').config();
const userRoutes = require('./routes/userRoutes');
const contactRoutes = require('./routes/contactRoutes');
const fileRoutes = require('./routes/fileRoutes');
const authController = require('./controllers/authController');
const authMiddleware = require('./middlewares/authMiddleware'); 
const fileController = require('./controllers/fileController');
const upload = require('./middlewares/uploadMiddleware');
const app = express();
const folderRoutes = require('./routes/folderRoutes');

app.use(cors()); 
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

app.use('/api/contacts', contactRoutes);
app.use('/api/folders', folderRoutes);
app.use('/api/users', userRoutes);
app.use('/api/files', fileRoutes);

app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.post('/api/files/upload', authMiddleware, upload.single('file'), fileController.uploadFile);

app.delete('/api/files/:id', authMiddleware, fileController.deleteFile);

app.get('/api/users/profile', authMiddleware, authController.getProfile);
app.get('/api/files/:id/download', authMiddleware, fileController.downloadFile);
app.get('/api/files', authMiddleware, fileController.getMyFiles);

app.put('/api/users/profile', authMiddleware, authController.updateProfile);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});