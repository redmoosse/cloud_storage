/**
 * @file folderRoutes.js
 * @brief Express routes for creating, renaming, deleting, and sharing folders.
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const { createFolder, getFolders, renameFolder, 
    deleteFolder, shareFolderWithContact, shareFolderWithEmail, 
    getFolderAccessList, revokeFolderAccess, getSharedFolders } = require('../controllers/folderController');

router.use(authMiddleware);

router.get('/shared', getSharedFolders);
router.get('/', getFolders);
router.get('/:id/access', getFolderAccessList);

router.put('/:id/rename', renameFolder);

router.delete('/:id', deleteFolder);
router.delete('/:id/share/:userId', revokeFolderAccess);

router.post('/', createFolder);
router.post('/:id/share/contact', shareFolderWithContact);
router.post('/:id/share/email', shareFolderWithEmail);

module.exports = router;