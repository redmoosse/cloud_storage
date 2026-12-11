/**
 * @file fileRoutes.js
 * @brief Express routes for file operations and sharing.
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const authMiddleware = require('../middlewares/authMiddleware');
const cacheMiddleware = require('../middlewares/cacheMiddleware');

const { 
  uploadFile, getMyFiles, deleteFile, downloadFile, shareWithContact, 
  togglePublicLink, downloadPublicFile, getSharedFiles, getPublicFileInfo, savePublicFile,
  getFileAccessList, shareWithEmail, revokeAccess, renameFile, moveFile, downloadBulkFiles
} = require('../controllers/fileController');

const upload = multer({ dest: 'uploads/' });

router.get('/', authMiddleware, getMyFiles);
router.get('/shared', authMiddleware, getSharedFiles);

router.get('/public/:token/info', getPublicFileInfo);
router.get('/public/:token/download', downloadPublicFile);
router.post('/public/:token/save', authMiddleware, savePublicFile);

router.use(authMiddleware);

router.post('/download/bulk', downloadBulkFiles);
router.get('/:id/download', downloadFile);
router.get('/:id/access', getFileAccessList);


router.post('/upload', upload.single('file'), uploadFile);
router.post('/:id/share/email', shareWithEmail);

router.delete('/:id/share/:userId', revokeAccess);
router.delete('/:id', deleteFile);

router.post('/:id/share/public', togglePublicLink);
router.post('/:id/share/contact', shareWithContact);

router.put('/:id/rename', renameFile);
router.put('/:id/move', moveFile);

module.exports = router;