import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useDropzone } from 'react-dropzone';
import {
  CloudUpload, FileText, HardDrive, Search, LayoutGrid, List, Users, Check,
  XCircle, CheckCircle, Menu, AlignJustify, ArrowUpDown, FolderPlus, ChevronRight,
  Settings, LogOut, X, Edit2, Image as ImageIcon, Trash2, Download, MoreVertical
} from 'lucide-react';

import { formatBytes, getFileIcon } from '../utils/helpers';
import UserAvatar from '../components/UserAvatar';
import ContactsView from '../components/ContactsView';
import FileLists from '../components/FileLists';

import ProfileModal from '../components/ProfileModal';
import ShareModal from '../components/ShareModal';
import PreviewModal from '../components/PreviewModal';

/**
 * @file Dashboard.jsx
 * @brief Main cloud storage dashboard page (files, folders, shared access, contacts, uploads).
 */

/**
 * @brief Formats estimated time remaining (ETA) in seconds into a human-readable string.
 * @param {number} seconds - Number of seconds.
 * @returns {string} Formatted ETA string.
 */
const formatETA = (seconds) => {
  if (!seconds || seconds < 1) return 'менше сек.';
  if (seconds < 60) return `${Math.round(seconds)} сек`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins} хв ${secs} сек`;
};

/**
 * @brief Main cloud storage dashboard component.
 * @returns {JSX.Element}
 */
export default function Dashboard() {
  const [activeTab, setActiveTab] = useState(localStorage.getItem('cloud_tab') || 'files');
  useEffect(() => { localStorage.setItem('cloud_tab', activeTab); }, [activeTab]);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [files, setFiles] = useState([]);
  const [sharedFiles, setSharedFiles] = useState([]);
  const [folders, setFolders] = useState([]);
  const [sharedFolders, setSharedFolders] = useState([]);
  const [currentFolder, setCurrentFolder] = useState(null);
  const [folderPath, setFolderPath] = useState([]);

  const [uploads, setUploads] = useState([]);

  const [selectedFile, setSelectedFile] = useState(null);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareItemType, setShareItemType] = useState('file');
  const [itemToShare, setItemToShare] = useState(null);
  const [selectedItems, setSelectedItems] = useState(new Set());

  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameItemType, setRenameItemType] = useState('file');
  const [itemToRename, setItemToRename] = useState(null);
  const [renameInput, setRenameInput] = useState('');

  const [itemToDelete, setItemToDelete] = useState(null);

  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const [isLocalSearchExpanded, setIsLocalSearchExpanded] = useState(false);
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  const [showGlobalSuggestions, setShowGlobalSuggestions] = useState(false);

  const [viewMode, setViewMode] = useState(localStorage.getItem('cloud_view') || 'list');
  const [isLayoutMenuOpen, setIsLayoutMenuOpen] = useState(false);
  useEffect(() => { localStorage.setItem('cloud_view', viewMode); }, [viewMode]);

  const [sortBy, setSortBy] = useState(localStorage.getItem('cloud_sort') || 'createdAt');
  const [sortOrder, setSortOrder] = useState(localStorage.getItem('cloud_sort_order') || 'desc');
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  useEffect(() => { localStorage.setItem('cloud_sort', sortBy); localStorage.setItem('cloud_sort_order', sortOrder); }, [sortBy, sortOrder]);

  const [clipboard, setClipboard] = useState({ action: null, items: new Set(), types: {} });

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isCreateFolderModalOpen, setIsCreateFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const [contacts, setContacts] = useState([]);
  const [contactRequests, setContactRequests] = useState([]);
  const [contactSearchEmail, setContactSearchEmail] = useState('');
  const [contactSearchResult, setContactSearchResult] = useState(null);
  const [contactSearchLoading, setContactSearchLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [toast, setToast] = useState(null);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const abortControllerRef = useRef(null);
  const profileMenuRef = useRef(null);
  const sortMenuRef = useRef(null);
  const layoutMenuRef = useRef(null);
  const globalMenuRef = useRef(null);
  const [isGlobalMenuOpen, setIsGlobalMenuOpen] = useState(false);
  const navigate = useNavigate();

  const MAX_STORAGE = 1073741824;

  const showToast = (msg, type = 'success') => { setToast({ message: msg, type }); setTimeout(() => setToast(null), 3500); };

  const handleLogout = useCallback(() => { localStorage.removeItem('token'); navigate('/auth'); }, [navigate]);

  const fetchBaseData = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const [sharedFilesRes, sharedFoldersRes, profileRes, contactsRes] = await Promise.all([
        axios.get('/api/files/shared', { headers: { Authorization: `Bearer ${token}` } }),
        axios.get('/api/folders/shared', { headers: { Authorization: `Bearer ${token}` } }),
        axios.get('/api/users/profile', { headers: { Authorization: `Bearer ${token}` } }),
        axios.get('/api/contacts', { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setSharedFiles(sharedFilesRes.data); setSharedFolders(sharedFoldersRes.data);
      setUser(profileRes.data); setContacts(contactsRes.data.contacts); setContactRequests(contactsRes.data.requests);
    } catch (err) { if (err.response?.status === 401) handleLogout(); }
  }, [handleLogout]);

  const toggleSelection = (e, id) => {
    e.stopPropagation();
    const newSet = new Set(selectedItems);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedItems(newSet);
  };

  const fetchMyStorage = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const folderId = currentFolder ? currentFolder.id : 'null';
      const [filesRes, foldersRes] = await Promise.all([
        axios.get(`/api/files?folderId=${folderId}`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`/api/folders?parentId=${folderId}`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setFiles(filesRes.data); setFolders(foldersRes.data);
    } catch (err) { if (err.response?.status === 401) handleLogout(); }
  }, [currentFolder, handleLogout]);

  useEffect(() => {
    fetchBaseData();
    const intervalId = setInterval(fetchBaseData, 5000);
    return () => clearInterval(intervalId);
  }, [fetchBaseData]);

  useEffect(() => {
    fetchMyStorage();
    const intervalId = setInterval(fetchMyStorage, 5000);
    return () => clearInterval(intervalId);
  }, [fetchMyStorage, activeTab]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setIsSettingsModalOpen(false); setIsShareModalOpen(false); setSelectedFile(null);
        setIsCreateFolderModalOpen(false); setIsRenameModalOpen(false); setItemToDelete(null); setIsUploadModalOpen(false);
        setIsProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc); return () => window.removeEventListener('keydown', handleEsc);
  }, []);
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setIsProfileMenuOpen(false);
      if (sortMenuRef.current && !sortMenuRef.current.contains(event.target)) setIsSortMenuOpen(false);
      if (layoutMenuRef.current && !layoutMenuRef.current.contains(event.target)) setIsLayoutMenuOpen(false);
      if (globalMenuRef.current && !globalMenuRef.current.contains(event.target)) setIsGlobalMenuOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePaste = async (targetFolderId) => {
    const itemsToMove = Array.from(clipboard.items);
    if (itemsToMove.length === 0) return;

    try {
      const token = localStorage.getItem('token');
      const movePromises = [];

      itemsToMove.forEach(id => {
        const type = clipboard.types?.[id];
        if (type === 'file') {
          movePromises.push(axios.put(`/api/files/${id}/move`, { folderId: targetFolderId }, { headers: { Authorization: `Bearer ${token}` } }));
        } else if (type === 'folder') {
          movePromises.push(axios.put(`/api/folders/${id}/move`, { parentId: targetFolderId }, { headers: { Authorization: `Bearer ${token}` } }));
        }
      });

      await Promise.all(movePromises);

      showToast(`Елементи (${itemsToMove.length}) вставлено!`);
      setClipboard({ action: null, items: new Set(), types: {} });
      setSelectedItems(new Set());
      fetchMyStorage();
    } catch (err) {
      showToast('Помилка вставки', 'error');
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyX') {
        if (selectedItems.size > 0) {
          const types = {};
          Array.from(selectedItems).forEach(id => {
            if (files.some(f => f.id === id) || sharedFiles.some(f => f.id === id)) types[id] = 'file';
            else if (folders.some(f => f.id === id) || sharedFolders.some(f => f.id === id)) types[id] = 'folder';
          });
          setClipboard({ action: 'cut', items: new Set(selectedItems), types });
          showToast(`Вирізано ${selectedItems.size} елементів`);
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyV') {
        if ((clipboard.action === 'cut' || clipboard.action === 'copy') && clipboard.items.size > 0) {
          handlePaste(currentFolder ? currentFolder.id : null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItems, clipboard, currentFolder, files, folders, sharedFiles, sharedFolders]);
  const handleSearchContact = async (e) => {
    e.preventDefault(); setContactSearchLoading(true); setContactSearchResult(null);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`/api/contacts/search?email=${contactSearchEmail}`,
        { headers: { Authorization: `Bearer ${token}` } });
      setContactSearchResult(response.data);
    } catch (err) { showToast('Не знайдено', 'error'); } finally { setContactSearchLoading(false); }
  };

  const handleAddContact = async (contactId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post('/api/contacts/add', { contactId }, { headers: { Authorization: `Bearer ${token}` } });
      showToast('Запит надіслано'); setContactSearchResult(null); setContactSearchEmail(''); fetchBaseData();
    } catch (err) { showToast(err.response?.data?.message || 'Помилка', 'error'); }
  };

  const handleDeleteContact = async (contactId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`/api/contacts/${contactId}`, { headers: { Authorization: `Bearer ${token}` } });
      showToast('Контакт видалено'); fetchBaseData();
    } catch (err) { showToast('Помилка видалення', 'error'); }
  };

  const handleRespondRequest = async (requestId, action) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`/api/contacts/request/${requestId}`, { action }, { headers: { Authorization: `Bearer ${token}` } });
      fetchBaseData(); showToast(action === 'ACCEPT' ? 'Додано' : 'Відхилено');
    } catch (err) { showToast('Помилка', 'error'); }
  };

  const handleOpenShare = (item, type) => { setItemToShare(item); setShareItemType(type); setIsShareModalOpen(true); };

  const handleOpenRename = (item, type) => {
    let currentItem = item;
    if (type === 'file') {
      const latest = files.find(f => f.id === item.id) || sharedFiles.find(f => f.id === item.id);
      if (latest) currentItem = latest;
    } else {
      const latest = folders.find(f => f.id === item.id) || sharedFolders.find(f => f.id === item.id);
      if (latest) currentItem = latest;
    }
    setItemToRename(currentItem); setRenameItemType(type);
    const name = type === 'file' ? currentItem.originalName : currentItem.name;
    setRenameInput(name); setIsRenameModalOpen(true);
  };

  const submitRename = async (e) => {
    e.preventDefault();
    if (!renameInput.trim()) return;
    try {
      const token = localStorage.getItem('token');
      const endpoint = renameItemType === 'file' ? `/api/files/${itemToRename.id}/rename` : `/api/folders/${itemToRename.id}/rename`;
      const res = await axios.put(`${endpoint}`, { newName: renameInput }, { headers: { Authorization: `Bearer ${token}` } });

      if (renameItemType === 'file') {
        const finalName = res.data.originalName || renameInput;
        setFiles(prev => prev.map(f => f.id === itemToRename.id ? { ...f, originalName: finalName } : f));
        setSharedFiles(prev => prev.map(f => f.id === itemToRename.id ? { ...f, originalName: finalName } : f));
        if (selectedFile?.id === itemToRename.id) setSelectedFile(null);
      } else {
        setFolders(prev => prev.map(f => f.id === itemToRename.id ? { ...f, name: renameInput } : f));
        setSharedFolders(prev => prev.map(f => f.id === itemToRename.id ? { ...f, name: renameInput } : f));
      }

      setIsRenameModalOpen(false); setItemToRename(null); setRenameInput(''); fetchMyStorage(); fetchBaseData(); showToast('Успішно перейменовано!');
    } catch (err) { showToast(err.response?.data?.message || 'Помилка', 'error'); }
  };

  const handleDeleteItem = (id, type) => {
    if (selectedItems.has(id) && selectedItems.size > 1) {
      setItemToDelete({ type: 'bulk', count: selectedItems.size });
    } else {
      setItemToDelete({ id, type });
    }
  };

  const handleActionMenuDownload = (file) => {
    if (selectedItems.has(file.id) && selectedItems.size > 1) {
      handleBulkDownload();
    } else {
      handleDownload(file);
    }
  };
  const confirmDelete = async () => {
    if (!itemToDelete) return;
    const token = localStorage.getItem('token');

    const currentItem = itemToDelete;
    const itemsArray = Array.from(selectedItems);

    setItemToDelete(null);
    setSelectedItems(new Set());

    if (currentItem.type === 'bulk') {
      let freedSpace = 0;
      itemsArray.forEach(id => {
        const fileObj = files.find(f => f.id === id) || sharedFiles.find(f => f.id === id);
        if (fileObj) freedSpace += fileObj.size;
      });

      setUser(prev => ({ ...prev, storageUsed: Math.max(0, prev.storageUsed - freedSpace) }));
      setFiles(prev => prev.filter(f => !itemsArray.includes(f.id)));
      setFolders(prev => prev.filter(f => !itemsArray.includes(f.id)));
      setSharedFiles(prev => prev.filter(f => !itemsArray.includes(f.id)));
      setSharedFolders(prev => prev.filter(f => !itemsArray.includes(f.id)));

      try {
        const deletePromises = itemsArray.map(id => {
          const isFile = files.some(f => f.id === id) || sharedFiles.some(f => f.id === id);
          const endpoint = isFile ? `/api/files/${id}` : `/api/folders/${id}`;
          return axios.delete(`${endpoint}`, { headers: { Authorization: `Bearer ${token}` } });
        });
        await Promise.all(deletePromises);
        showToast(`Успішно видалено ${itemsArray.length} елементів`);
      } catch (err) {
        showToast('Помилка при видаленні', 'error');
        fetchMyStorage();
      }
      return;
    }

    const { id, type } = currentItem;

    if (type === 'file') {
      const deletedFile = files.find(f => f.id === id) || sharedFiles.find(f => f.id === id);
      if (deletedFile) setUser(prev => ({ ...prev, storageUsed: Math.max(0, prev.storageUsed - deletedFile.size) }));
      setFiles(prev => prev.filter(f => f.id !== id));
      setSharedFiles(prev => prev.filter(f => f.id !== id));
      if (selectedFile?.id === id) setSelectedFile(null);
    } else {
      setFolders(prev => prev.filter(f => f.id !== id));
      setSharedFolders(prev => prev.filter(f => f.id !== id));
    }

    try {
      const endpoint = type === 'file' ? `/api/files/${id}` : `/api/folders/${id}`;
      await axios.delete(`${endpoint}`, { headers: { Authorization: `Bearer ${token}` } });
      showToast('Успішно видалено');
    } catch (err) {
      showToast(err.response?.data?.message || 'Помилка видалення', 'error');
      fetchMyStorage();
    }
  };

  const handleDownload = async (file) => {
    const taskId = Math.random().toString(36).substring(7);
    const controller = new AbortController();

    setUploads(prev => [...prev, {
      id: taskId,
      name: file.originalName,
      type: 'download',
      progress: 0,
      loaded: 0,
      total: file.size,
      timeRemaining: 0,
      controller
    }]);

    let lastTime = Date.now();
    let lastLoaded = 0;

    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`/api/files/${file.id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
        signal: controller.signal,
        onDownloadProgress: (e) => {
          const currentTime = Date.now();
          const timeDiff = (currentTime - lastTime) / 1000;

          if (timeDiff > 0.5 || e.loaded === e.total) {
            const speed = (e.loaded - lastLoaded) / timeDiff;
            const remainingBytes = e.total - e.loaded;
            const eta = speed > 0 ? remainingBytes / speed : 0;

            setUploads(prev => prev.map(u => u.id === taskId ? {
              ...u, progress: Math.round((e.loaded * 100) / e.total), loaded: e.loaded, timeRemaining: eta
            } : u));

            lastTime = currentTime; lastLoaded = e.loaded;
          } else {
            setUploads(prev => prev.map(u => u.id === taskId ? {
              ...u, progress: Math.round((e.loaded * 100) / e.total), loaded: e.loaded
            } : u));
          }
        }
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a'); link.href = url; link.setAttribute('download', file.originalName);
      document.body.appendChild(link); link.click(); link.remove();

      showToast(`Скачування ${file.originalName} завершено`);
    } catch (err) {
      if (axios.isCancel(err)) showToast(`Скачування ${file.originalName} скасовано`, 'error');
      else showToast("Помилка скачування", "error");
    } finally {
      setUploads(prev => prev.filter(u => u.id !== taskId));
    }
  };

  const handleBulkDownload = async () => {
    const fileIds = Array.from(selectedItems).filter(id => {
      return files.some(f => f.id === id) || sharedFiles.some(f => f.id === id);
    });

    if (fileIds.length === 0) return;

    if (fileIds.length === 1) {
      const fileToDownload = files.find(f => f.id === fileIds[0]) || sharedFiles.find(f => f.id === fileIds[0]);
      if (fileToDownload) handleDownload(fileToDownload);
      setSelectedItems(new Set());
      return;
    }

    const taskId = Math.random().toString(36).substring(7);
    const controller = new AbortController();

    setUploads(prev => [...prev, {
      id: taskId,
      name: 'archive.zip',
      type: 'download',
      progress: 0,
      loaded: 0,
      total: 100,
      timeRemaining: 0,
      controller
    }]);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('/api/files/download/bulk', { fileIds }, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
        signal: controller.signal,
        onDownloadProgress: (e) => {
          if (e.total) {
            setUploads(prev => prev.map(u => u.id === taskId ? {
              ...u, progress: Math.round((e.loaded * 100) / e.total), loaded: e.loaded, total: e.total
            } : u));
          } else {
            setUploads(prev => prev.map(u => u.id === taskId ? {
              ...u, loaded: e.loaded
            } : u));
          }
        }
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'archive.zip');
      document.body.appendChild(link);
      link.click();
      link.remove();

      showToast(`Скачування архіву завершено`);
    } catch (err) {
      if (axios.isCancel(err)) showToast(`Скачування архіву скасовано`, 'error');
      else showToast("Помилка скачування архіву", "error");
    } finally {
      setUploads(prev => prev.filter(u => u.id !== taskId));
      setSelectedItems(new Set());
    }
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post('/api/folders', {
        name: newFolderName,
        parentId: currentFolder ? currentFolder.id : null
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
      );

      if (res.data) setFolders(prev => [res.data, ...prev]);

      setNewFolderName(''); setIsCreateFolderModalOpen(false); fetchMyStorage(); showToast('Папку створено');
    } catch (err) { showToast('Помилка', 'error'); }
  };

  const onDrop = useCallback((acceptedFiles) => {
    setIsUploadModalOpen(false);

    acceptedFiles.forEach(async (file) => {
      const usedSpace = user?.storageUsed || 0;
      const availableSpace = MAX_STORAGE - usedSpace;

      if (file.size > availableSpace) {
        showToast(`Недостатньо місця для ${file.name}!`, 'error');
        return;
      }

      const uploadId = Math.random().toString(36).substring(7);
      const controller = new AbortController();

      setUploads(prev => [...prev, {
        id: uploadId,
        name: file.name,
        type: 'upload',
        progress: 0,
        loaded: 0,
        total: file.size,
        speed: 0,
        timeRemaining: 0,
        controller
      }]);

      const formData = new FormData();
      formData.append('file', file);
      if (currentFolder) formData.append('folderId', currentFolder.id);

      let lastTime = Date.now();
      let lastLoaded = 0;

      try {
        const token = localStorage.getItem('token');
        const response = await axios.post('/api/files/upload', formData, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
          signal: controller.signal,
          onUploadProgress: (e) => {
            const currentTime = Date.now();
            const timeDiff = (currentTime - lastTime) / 1000;

            if (timeDiff > 0.5 || e.loaded === e.total) {
              const speed = (e.loaded - lastLoaded) / timeDiff;
              const remainingBytes = e.total - e.loaded;
              const eta = speed > 0 ? remainingBytes / speed : 0;

              setUploads(prev => prev.map(u => u.id === uploadId ? {
                ...u, progress: Math.round((e.loaded * 100) / e.total), loaded: e.loaded, timeRemaining: eta
              } : u));

              lastTime = currentTime; lastLoaded = e.loaded;
            } else {
              setUploads(prev => prev.map(u => u.id === uploadId ? {
                ...u, progress: Math.round((e.loaded * 100) / e.total), loaded: e.loaded
              } : u));
            }
          }
        });

        setUser(prev => ({ ...prev, storageUsed: prev.storageUsed + file.size }));
        if (response.data) {
          setFiles(prev => [response.data, ...prev]);
        }

        showToast(`Файл ${file.name} завантажено`);

      } catch (err) {
        if (axios.isCancel(err)) showToast(`Завантаження ${file.name} скасовано`, 'error');
        else showToast(err.response?.data?.message || `Помилка: ${file.name}`, 'error');
      } finally {
        setUploads(prev => prev.filter(u => u.id !== uploadId));
      }
    });
  }, [currentFolder, fetchMyStorage, fetchBaseData, user]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, noClick: true });

  const handleDropFileToFolder = async (e, targetFolderId) => {
    e.preventDefault(); e.currentTarget.classList.remove('bg-indigo-50', 'ring-2', 'ring-indigo-400');
    const fileId = e.dataTransfer.getData('fileId'); if (!fileId) return;

    let itemsToMove = [];
    if (selectedItems.has(fileId)) {
      itemsToMove = Array.from(selectedItems).filter(id => files.some(f => f.id === id) || sharedFiles.some(f => f.id === id));
    } else {
      if (fileId && (files.some(f => f.id === fileId) || sharedFiles.some(f => f.id === fileId))) {
        itemsToMove = [fileId];
      }
    }

    if (itemsToMove.length === 0) return;

    setFiles(prev => prev.filter(f => !itemsToMove.includes(f.id)));
    setSharedFiles(prev => prev.filter(f => !itemsToMove.includes(f.id)));

    try {
      const token = localStorage.getItem('token');
      await Promise.all(itemsToMove.map(id =>
        axios.put(`/api/files/${id}/move`, { folderId: targetFolderId }, { headers: { Authorization: `Bearer ${token}` } })
      ));
      setSelectedItems(new Set());
      showToast(`Файли (${itemsToMove.length}) переміщено!`);
      fetchMyStorage();
    } catch (err) {
      fetchMyStorage();
      showToast('Помилка переміщення', 'error');
    }
  };

  const handleFolderClick = (folder) => {
    setFiles([]); setFolders([]); setCurrentFolder(folder); setFolderPath([...folderPath, folder]); setLocalSearchTerm('');
  };

  const handleBreadcrumbClick = (folder, index) => {
    if (currentFolder?.id === folder?.id) { fetchMyStorage(); return; }
    setFiles([]); setFolders([]);
    if (!folder) { setCurrentFolder(null); setFolderPath([]); }
    else { setCurrentFolder(folder); setFolderPath(folderPath.slice(0, index + 1)); }
    setLocalSearchTerm('');
  };

  const navigateToMyDrive = () => {
    if (activeTab === 'files' && !currentFolder) { fetchMyStorage(); return; }
    setFiles([]); setFolders([]); setActiveTab('files'); setCurrentFolder(null); setFolderPath([]); setIsMobileMenuOpen(false);
  };

  const navigateToShared = () => {
    if (activeTab === 'shared' && !currentFolder) { fetchBaseData(); return; }
    setFiles([]); setFolders([]); setActiveTab('shared'); setCurrentFolder(null); setFolderPath([]); setIsMobileMenuOpen(false);
  };

  const navigateToContacts = () => {
    setActiveTab('contacts'); setCurrentFolder(null); setFolderPath([]); setIsMobileMenuOpen(false);
  };

  const displayFiles = currentFolder ? files : (activeTab === 'files' ? files : sharedFiles);
  const displayFolders = currentFolder ? folders : (activeTab === 'files' ? folders : sharedFolders);

  const localFilteredFiles = displayFiles.filter(f => f.originalName.toLowerCase().includes(localSearchTerm.toLowerCase())).sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'createdAt') comparison = new Date(a.createdAt) - new Date(b.createdAt);
    if (sortBy === 'originalName') comparison = a.originalName.localeCompare(b.originalName);
    if (sortBy === 'size') comparison = a.size - b.size;
    return sortOrder === 'desc' ? -comparison : comparison;
  });

  const localFilteredFolders = displayFolders.filter(f => f.name.toLowerCase().includes(localSearchTerm.toLowerCase())).sort((a, b) => {
    let comparison = a.name.localeCompare(b.name);
    if (sortBy === 'createdAt') comparison = new Date(a.createdAt) - new Date(b.createdAt);
    return sortOrder === 'desc' ? -comparison : comparison;
  });

  const groupedGalleryFiles = localFilteredFiles.reduce((groups, f) => {
    const monthYear = new Date(f.createdAt).toLocaleString('uk-UA', { month: 'long', year: 'numeric' });
    const cap = monthYear.charAt(0).toUpperCase() + monthYear.slice(1);
    if (!groups[cap]) groups[cap] = []; groups[cap].push(f); return groups;
  }, {});

  const totalSelectableCount = localFilteredFolders.length + localFilteredFiles.length;
  const handleSelectAll = () => {
    if (selectedItems.size === totalSelectableCount) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set([
        ...localFilteredFolders.map(f => f.id),
        ...localFilteredFiles.map(f => f.id)
      ]));
    }
  };

  const allFiles = [...files, ...sharedFiles];
  const globalSuggestions = globalSearchTerm.trim() === '' ? [] : allFiles.filter(f => f.originalName.toLowerCase().includes(globalSearchTerm.toLowerCase()));

  return (
    <div className="min-h-screen bg-white w-full text-slate-900 font-sans relative flex flex-col" {...getRootProps()}>
      <input {...getInputProps()} />
      <header className="bg-white border-b border-slate-200 w-full relative z-40 px-4 py-2 flex justify-between items-center h-14">
        <div className="flex items-center space-x-2 text-slate-800">
          <button onClick={() => setIsMobileMenuOpen(true)}
            className="md:hidden p-1 -ml-2 text-slate-600 hover:bg-slate-100 rounded-full border-none bg-transparent">
            <Menu size={24} />
          </button>
          <HardDrive size={24} className="text-indigo-600 hidden sm:block" />
          <h1 className="text-lg font-bold">CloudStorage</h1>
        </div>

        {isPlanModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-[200] p-4 overflow-y-auto"
            onMouseDown={() => setIsPlanModalOpen(false)}>
            <div className="bg-white rounded-[40px] shadow-2xl w-full max-w-5xl overflow-hidden animate-in zoom-in-95 my-8"
              onMouseDown={(e) => e.stopPropagation()}>
              <div className="p-6 sm:p-8 border-b border-slate-100 flex justify-between items-center bg-white sticky top-0 z-10">
                <h3 className="font-black text-2xl sm:text-3xl text-slate-800 flex items-center gap-3">
                  <span className="text-3xl">🚀</span> Оберіть свій план
                </h3>
                <button onClick={() => setIsPlanModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-full border-none bg-transparent cursor-pointer transition-colors"><X size={24} /></button>
              </div>

              <div className="p-6 sm:p-8 bg-slate-50 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-slate-200 hover:border-indigo-200 transition-all flex flex-col">
                  <h4 className="text-xl font-black text-slate-800 mb-2">Персональний</h4>
                  <div className="text-4xl font-black text-slate-900 mb-1">1 ГБ</div>
                  <p className="text-sm font-bold text-slate-400 mb-6">Базове сховище</p>
                  <ul className="space-y-4 mb-8 flex-1">
                    <li className="flex items-center gap-3 text-sm font-bold text-slate-600"><CheckCircle size={18}
                      className="text-emerald-500" /> Зберігання файлів</li>
                    <li className="flex items-center gap-3 text-sm font-bold text-slate-600"><CheckCircle size={18}
                      className="text-emerald-500" /> Базовий доступ</li>
                  </ul>
                  <button disabled
                    className="w-full py-3.5 bg-slate-100 text-slate-500 font-black rounded-2xl 
                border-none cursor-not-allowed text-sm">Поточний план</button>
                </div>

                <div className="bg-indigo-600 p-6 sm:p-8 rounded-3xl border-2 border-indigo-500 shadow-2xl 
              text-white transform md:-translate-y-4 flex flex-col relative">
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 bg-amber-400 
                text-amber-900 text-[10px] font-black uppercase px-4 py-1.5 rounded-full tracking-widest shadow-sm">Популярний</div>
                  <h4 className="text-xl font-black text-indigo-100 mb-2">Pro</h4>
                  <div className="text-4xl font-black text-white mb-1">15 ГБ</div>
                  <p className="text-sm font-bold text-indigo-300 mb-6">Для активних користувачів</p>
                  <ul className="space-y-4 mb-8 flex-1">
                    <li className="flex items-center gap-3 text-sm font-bold text-indigo-50"><CheckCircle size={18}
                      className="text-amber-400" /> 15 ГБ місця</li>
                    <li className="flex items-center gap-3 text-sm font-bold text-indigo-50"><CheckCircle size={18}
                      className="text-amber-400" /> Пріоритетна підтримка</li>
                    <li className="flex items-center gap-3 text-sm font-bold text-indigo-50"><CheckCircle size={18}
                      className="text-amber-400" /> Ділення великими файлами</li>
                  </ul>
                  <button onClick={() => { setIsPlanModalOpen(false); showToast('Ваш запит оброблюється...', 'success'); }}
                    className="w-full py-3.5 bg-white text-indigo-600 hover:bg-indigo-50 font-black rounded-2xl 
                border-none cursor-pointer transition-colors text-sm shadow-md">
                    Оновити до Pro
                  </button>
                </div>

                <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-slate-200 hover:border-indigo-200 transition-all flex flex-col">
                  <h4 className="text-xl font-black text-slate-800 mb-2">Корпоративний</h4>
                  <div className="text-4xl font-black text-slate-900 mb-1">100 ГБ+</div>
                  <p className="text-sm font-bold text-slate-400 mb-6">Для великих команд</p>
                  <ul className="space-y-4 mb-8 flex-1">
                    <li className="flex items-center gap-3 text-sm font-bold text-slate-600"><CheckCircle size={18}
                      className="text-emerald-500" /> Максимальне сховище</li>
                    <li className="flex items-center gap-3 text-sm font-bold text-slate-600"><CheckCircle size={18}
                      className="text-emerald-500" /> Адмін-панель</li>
                    <li className="flex items-center gap-3 text-sm font-bold text-slate-600"><CheckCircle size={18}
                      className="text-emerald-500" /> Спільні папки для компанії</li>
                  </ul>
                  <button onClick={() => { setIsPlanModalOpen(false); showToast('Зв\'яжіться з підтримкою для підключення', 'success'); }}
                    className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-2xl 
                border-none cursor-pointer transition-colors text-sm">
                    Зв'язатися з нами
                  </button>
                </div>

              </div>
            </div>
          </div>
        )}

        <div className="flex-1 max-w-2xl mx-4 sm:mx-8 relative hidden sm:block">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} />
          <input type="text" placeholder="Пошук..." value={globalSearchTerm} onChange={(e) => {
            setGlobalSearchTerm(e.target.value);
            setShowGlobalSuggestions(true);
          }} onFocus={() =>
            setShowGlobalSuggestions(true)} onBlur={() => setTimeout(() =>
              setShowGlobalSuggestions(false), 200)} className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-full 
            focus:bg-white outline-none text-sm transition-all" />
          {showGlobalSuggestions && globalSuggestions.length > 0 && (
            <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-xl 
            border border-slate-100 max-h-64 overflow-y-auto z-50 py-2">
              {globalSuggestions.map(f => (
                <div key={f.id} onMouseDown={() => {
                  if (f.userId === user?.id)
                    setActiveTab('files'); else
                    setActiveTab('shared');
                  setSelectedFile(f);
                  setGlobalSearchTerm('');
                  setShowGlobalSuggestions(false);
                }}
                  className="flex items-center gap-3 px-4 py-2 hover:bg-slate-50 cursor-pointer">
                  {getFileIcon(f.mimeType)}
                  <div className="flex flex-col truncate"><span className="text-sm font-bold">{f.originalName}</span>
                    <span className="text-[10px] text-slate-500">{f.userId === user?.id ? 'Мій диск' : 'Спільні файли'}</span></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={() => setIsPlanModalOpen(true)}
            className="px-3 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-amber-400 to-orange-500 
            hover:from-amber-500 hover:to-orange-600 text-white text-xs font-black rounded-full 
            shadow-sm hover:shadow-md hover:scale-105 transition-all border-none cursor-pointer flex items-center gap-1.5"
          >
            <span className="text-sm">💎</span>
            <span className="hidden sm:inline">Змінити план</span>
            <span className="sm:hidden">План</span>
          </button>

          <div className="relative" ref={profileMenuRef}>
            <button onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)} className="p-1 rounded-full hover:bg-slate-100 
            transition-colors border-none bg-transparent cursor-pointer">
              <UserAvatar userData={user} size="w-8 h-8 sm:w-9 sm:h-9" />
            </button>
            {isProfileMenuOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl py-2 z-50 border border-slate-200">
                <div className="px-4 py-2 border-b border-slate-100 mb-1">
                  <p className="text-sm font-bold text-slate-900">{user?.firstName} {user?.lastName || ''}</p>
                  <p className="text-xs text-slate-500">{user?.email}</p>
                </div>
                <button onClick={() => { setIsProfileMenuOpen(false); setIsSettingsModalOpen(true); }}
                  className="w-full border-none text-left px-4 py-2 text-sm hover:bg-slate-50 flex items-center bg-transparent cursor-pointer">
                  <Settings size={16} className="mr-3 text-slate-500" /> Налаштування</button>
                <button onClick={handleLogout}
                  className="w-full border-none text-left px-4 py-2 text-sm hover:bg-slate-50 flex items-center 
                text-rose-600 bg-transparent cursor-pointer"><LogOut size={16} className="mr-3" /> Вийти</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden relative">

        {isMobileMenuOpen && (
          <div className="fixed inset-0 bg-slate-900/50 z-[45] md:hidden" onClick={() => setIsMobileMenuOpen(false)} />
        )}

        <div className={`
          fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-100 flex flex-col pt-4 shrink-0 
          overflow-y-auto transform transition-transform duration-300
          md:relative md:translate-x-0 md:z-auto
          ${isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}
        `}>
          <div className="flex justify-between items-center px-4 mb-4 md:hidden">
            <h2 className="text-lg font-bold text-slate-800">Меню</h2>
            <button onClick={() => setIsMobileMenuOpen(false)} className="p-1 hover:bg-slate-100 rounded-full 
            border-none bg-transparent"><X size={20} />
            </button>
          </div>

          <div className="px-4 mb-6 flex flex-col gap-3">
            <button onClick={() => { setIsUploadModalOpen(true); setIsMobileMenuOpen(false); }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-full py-3.5 px-4 flex items-center 
            justify-center gap-2 cursor-pointer font-bold text-[15px] border-none w-full transition-colors shadow-sm">
              <CloudUpload size={20} /> Завантажити
            </button>
            {activeTab === 'files' && <button onClick={() => {
              setIsCreateFolderModalOpen(true);
              setIsMobileMenuOpen(false);
            }} className="bg-white border-2 hover:border-indigo-400 hover:text-indigo-700 
              text-slate-700 rounded-full py-3 px-4 flex items-center justify-center gap-2 font-bold text-sm w-full transition-colors">
              <FolderPlus size={18} /> Нова папка</button>}
          </div>

          <div className="flex flex-col space-y-1 px-2">
            <button onClick={navigateToMyDrive} className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-sm 
              font-bold transition-all border-none ${activeTab === 'files' ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100 bg-transparent'}`}>
              <HardDrive size={18} /> Мій диск
            </button>
            <button onClick={navigateToShared} className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold 
              transition-all border-none ${activeTab === 'shared' ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100 bg-transparent'}`}>
              <Users size={18} /> Доступні мені
            </button>
            <button onClick={navigateToContacts} className={`flex items-center justify-between px-4 py-3 rounded-2xl 
              text-sm font-bold transition-all border-none ${activeTab === 'contacts' ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100 bg-transparent'}`}>
              <div className="flex items-center gap-3"><Users size={18} /> Контакти</div>
              {contactRequests?.length > 0 && <span className="bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm">{
                contactRequests.length} </span>}
            </button>
          </div>

          <div className="mt-auto p-4 border-t border-slate-100">
            <div className="w-full bg-slate-200 rounded-full h-1.5 mb-2">
              <div className={`h-1.5 rounded-full ${((user?.storageUsed || 0) / MAX_STORAGE) * 100 > 90 ? 'bg-rose-500' : 'bg-indigo-600'}`}
                style={{ width: `${((user?.storageUsed || 0) / MAX_STORAGE) * 100}%` }}></div></div>
            <p className="text-[11px] text-slate-500 font-medium">Використано {formatBytes(user?.storageUsed || 0)} із {
              formatBytes(MAX_STORAGE)}</p>
          </div>
        </div>

        <div className="flex-1 bg-white p-4 md:p-6 overflow-y-auto relative min-w-0">
          {activeTab === 'contacts' ? (
            <ContactsView
              contactSearchEmail={contactSearchEmail}
              setContactSearchEmail={setContactSearchEmail}
              handleSearchContact={handleSearchContact}
              contactSearchLoading={contactSearchLoading}
              contactSearchResult={contactSearchResult}
              handleAddContact={handleAddContact}
              contactRequests={contactRequests}
              handleRespondRequest={handleRespondRequest}
              contacts={contacts}
              handleDeleteContact={handleDeleteContact} />
          ) : (
            <>
              {(activeTab === 'files' || currentFolder) && (
                <div className="flex items-center text-sm font-bold text-slate-600 mb-2 gap-1 
                flex-wrap rounded-lg px-1 py-1 transition-all duration-200"
                  onDragOver={(e) => {
                    if (!currentFolder) return;
                    e.preventDefault();
                    e.currentTarget.classList.add('bg-indigo-50', 'ring-2', 'ring-indigo-300');
                  }}
                  onDragLeave={(e) => {
                    e.currentTarget.classList.remove('bg-indigo-50', 'ring-2', 'ring-indigo-300');
                  }}
                  onDrop={(e) => {
                    e.currentTarget.classList.remove('bg-indigo-50', 'ring-2', 'ring-indigo-300');
                    if (!currentFolder) return;
                    const parentId = folderPath.length >= 2 ? folderPath[folderPath.length - 2].id : null; handleDropFileToFolder(e, parentId);
                  }}
                >
                  <button onClick={() =>
                    handleBreadcrumbClick(null, -1)}
                    onDragOver={(e) => {
                      e.preventDefault(); e.stopPropagation();
                      e.currentTarget.classList.add('bg-indigo-50');
                    }} onDragLeave={(e) =>
                      e.currentTarget.classList.remove('bg-indigo-50')} onDrop={(e) => {
                        e.stopPropagation(); e.currentTarget.classList.remove('bg-indigo-50');
                        handleDropFileToFolder(e, null);
                      }}
                    className="hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded border-none bg-transparent">
                    {activeTab === 'files' ? 'Мій диск' : 'Доступні мені'}
                  </button>
                  {folderPath.map((f, i) => (
                    <React.Fragment key={f.id}><ChevronRight size={14} className="text-slate-400" /><button onClick={() =>
                      handleBreadcrumbClick(f, i)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        e.currentTarget.classList.add('bg-indigo-50');
                      }}
                      onDragLeave={(e) =>
                        e.currentTarget.classList.remove('bg-indigo-50')}
                      onDrop={(e) => {
                        e.stopPropagation();
                        e.currentTarget.classList.remove('bg-indigo-50');
                        handleDropFileToFolder(e, f.id);
                      }}
                      className="hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded border-none 
                            bg-transparent truncate max-w-[120px] sm:max-w-[150px]">{f.name}
                    </button></React.Fragment>
                  ))}
                </div>
              )}
              {activeTab === 'shared' && !currentFolder && <h2 className="text-xl font-bold text-slate-800 mb-4">Доступні мені</h2>}

              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center h-9">
                  {isLocalSearchExpanded ? (
                    <div className="flex items-center bg-slate-100 rounded-full px-3 h-full w-full sm:w-auto">
                      <Search size={14} className="text-slate-400" />
                      <input autoFocus type="text" placeholder="У цій папці..."
                        value={localSearchTerm} onChange={e =>
                          setLocalSearchTerm(e.target.value)}
                        className="bg-transparent border-none outline-none text-sm w-full sm:w-48 ml-2 font-medium" />
                      <button onClick={() => {
                        setIsLocalSearchExpanded(false);
                        setLocalSearchTerm('');
                      }}
                        className="text-slate-400 hover:text-rose-500 ml-1 border-none bg-transparent p-0"><X size={14} />
                      </button>
                    </div>
                  ) : (<button onClick={() => setIsLocalSearchExpanded(true)}
                    className="w-9 h-9 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-full border-none bg-transparent">
                    <Search size={18} />
                  </button>)}
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  <div className="relative sort-menu z-30" ref={sortMenuRef}>
                    <button onClick={() => setIsSortMenuOpen(!isSortMenuOpen)}
                      className="flex items-center gap-2 h-9 px-3 hover:bg-slate-100 rounded-lg 
                    text-slate-600 font-bold text-sm border-none bg-transparent cursor-pointer">
                      <span>
                        Сортувати
                      </span>
                    </button>
                    {isSortMenuOpen && (
                      <div className="absolute right-0 mt-2 w-40 bg-white border border-slate-200 rounded-xl shadow-xl py-1">
                        <button onClick={() => { setSortBy('createdAt'); setIsSortMenuOpen(false); }}
                          className="w-full text-left px-4 py-2 text-sm hover:bg-slate-50 flex justify-between border-none bg-transparent">
                          За датою
                          {sortBy === 'createdAt' && <Check size={14} />}
                        </button>
                        <button onClick={() => { setSortBy('originalName'); setIsSortMenuOpen(false); }}
                          className="w-full text-left px-4 py-2 text-sm hover:bg-slate-50 flex justify-between border-none bg-transparent">
                          За назвою
                          {sortBy === 'originalName' && <Check size={14} />}
                        </button>
                        <button onClick={() => { setSortBy('size'); setIsSortMenuOpen(false); }}
                          className="w-full text-left px-4 py-2 text-sm hover:bg-slate-50 flex justify-between border-none bg-transparent">
                          За розміром
                          {sortBy === 'size' && <Check size={14} />}
                        </button>
                      </div>
                    )}
                  </div>
                  <button onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                    className="h-9 w-9 flex items-center justify-center hover:bg-slate-100 rounded-lg text-slate-600 border-none bg-transparent">
                    <ArrowUpDown size={16} className={sortOrder === 'asc' ? 'rotate-180' : ''} />
                  </button>
                  <div className="relative layout-menu z-30" ref={layoutMenuRef}>
                    <button onClick={() => setIsLayoutMenuOpen(!isLayoutMenuOpen)}
                      className="flex items-center gap-2 h-9 px-3 hover:bg-slate-100 rounded-full text-slate-600 font-bold 
                  text-sm border-none bg-transparent cursor-pointer">
                      <Menu size={18} />
                      <span className="hidden sm:inline">
                        Вигляд
                      </span>
                    </button>
                    {isLayoutMenuOpen && (
                      <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl py-2">
                        <button onClick={() => { setViewMode('compact'); setIsLayoutMenuOpen(false); }}
                          className={`w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex justify-between border-none
                          bg-transparent ${viewMode === 'compact' && 'text-indigo-600 font-bold'}`}>
                          <div className="flex gap-3">
                            <AlignJustify size={16} />
                            Компактний
                          </div>
                        </button>
                        <button onClick={() => { setViewMode('list'); setIsLayoutMenuOpen(false); }}
                          className={`w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex justify-between border-none
                          bg-transparent ${viewMode === 'list' && 'text-indigo-600 font-bold'}`}>
                          <div className="flex gap-3">
                            <List size={16} />
                            Список
                          </div>
                        </button>
                        <button onClick={() => { setViewMode('grid'); setIsLayoutMenuOpen(false); }}
                          className={`w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex justify-between border-none 
                         bg-transparent ${viewMode === 'grid' && 'text-indigo-600 font-bold'}`}>
                          <div className="flex gap-3">
                            <LayoutGrid size={16} />
                            Сітка
                          </div>
                        </button>
                        <button onClick={() => { setViewMode('gallery'); setIsLayoutMenuOpen(false); }}
                          className={`w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex justify-between border-none 
                         bg-transparent ${viewMode === 'gallery' && 'text-indigo-600 font-bold'}`}>
                          <div className="flex gap-3">
                            <ImageIcon size={16} /> Галерея
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="relative global-menu z-30 ml-2" ref={globalMenuRef}>
                    <button onClick={() => setIsGlobalMenuOpen(!isGlobalMenuOpen)}
                      className="flex items-center justify-center h-9 w-9 hover:bg-slate-100 rounded-full text-slate-600 border-none bg-transparent cursor-pointer">
                      <MoreVertical size={18} />
                    </button>
                    {isGlobalMenuOpen && (
                      <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl py-2">
                        <button onClick={() => {
                          if (selectedItems.size > 0) {
                            const types = {};
                            Array.from(selectedItems).forEach(id => {
                              if (files.some(f => f.id === id) || sharedFiles.some(f => f.id === id)) types[id] = 'file';
                              else if (folders.some(f => f.id === id) || sharedFolders.some(f => f.id === id)) types[id] = 'folder';
                            });
                            setClipboard({ action: 'cut', items: new Set(selectedItems), types });
                            showToast(`Вирізано ${selectedItems.size} елементів`);
                          }
                          setIsGlobalMenuOpen(false);
                        }}
                          className={`w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex gap-3 border-none bg-transparent cursor-pointer ${selectedItems.size === 0 ? 'opacity-50 cursor-not-allowed' : 'text-slate-700'}`}
                          disabled={selectedItems.size === 0}>
                          Вирізати {selectedItems.size > 0 && `(${selectedItems.size})`}
                        </button>
                        <button onClick={() => {
                          if (clipboard.action === 'cut' && clipboard.items.size > 0) {
                            handlePaste(currentFolder ? currentFolder.id : null);
                          }
                          setIsGlobalMenuOpen(false);
                        }}
                          className={`w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex gap-3 border-none bg-transparent cursor-pointer ${!(clipboard.action === 'cut' && clipboard.items.size > 0) ? 'opacity-50 cursor-not-allowed' : 'text-slate-700'}`}
                          disabled={!(clipboard.action === 'cut' && clipboard.items.size > 0)}>
                          Вставити ({clipboard.items.size})
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {selectedItems.size > 0 && (
                <div className="fixed bottom-6 left-0 md:left-64 right-0 z-[60] px-4 md:px-6 pb-2 pointer-events-none">
                  <div className="bg-indigo-600 text-white px-4 sm:px-6 py-3 rounded-2xl 
                  flex justify-between items-center shadow-2xl pointer-events-auto animate-in slide-in-from-bottom-6">
                    <span className="font-bold flex items-center gap-2 shrink-0">
                      <CheckCircle size={20} /> Виділено: {selectedItems.size}
                    </span>
                    <div className="flex gap-1.5 sm:gap-3 items-center flex-wrap justify-end">
                      <button onClick={handleSelectAll} className="flex items-center gap-2 text-white bg-indigo-500 hover:bg-indigo-400 
                        px-3 py-1.5 rounded-lg border-none cursor-pointer text-sm font-bold transition-colors">
                        <Check size={16} /> <span className="hidden sm:inline">
                          {selectedItems.size === totalSelectableCount ? 'Зняти все' : 'Виділити все'}</span>
                      </button>
                      <button onClick={handleBulkDownload}
                        className="flex items-center gap-2 text-white bg-indigo-500 hover:bg-indigo-400 px-3 py-1.5 
                        rounded-lg border-none cursor-pointer text-sm font-bold transition-colors">
                        <Download size={16} />
                        <span className="hidden sm:inline">
                          Скачати
                        </span>
                      </button>
                      <button onClick={() => setItemToDelete({ type: 'bulk', count: selectedItems.size })}
                        className="flex items-center gap-2 text-white bg-rose-500 hover:bg-rose-400 px-3 py-1.5 
                        rounded-lg border-none cursor-pointer text-sm font-bold transition-colors">
                        <Trash2 size={16} />
                        <span className="hidden sm:inline">
                          Видалити
                        </span>
                      </button>
                      <div className="w-px h-6 bg-indigo-400 mx-0.5 sm:mx-1">
                      </div>
                      <button onClick={() => setSelectedItems(new Set())} className="text-indigo-100 hover:text-white bg-transparent 
                        border-none cursor-pointer text-sm font-bold">
                        Скинути
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {localFilteredFiles.length === 0 && localFilteredFolders.length === 0 ? (
                <div className="flex flex-col items-center justify-center flex-1 text-slate-400 mt-20">
                  <FileText size={48} className="mb-4 opacity-30" />
                  <p className="text-base font-bold">
                    Папка порожня
                  </p>
                </div>
              ) : (
                <FileLists
                  viewMode={viewMode} activeTab={activeTab}
                  localFilteredFolders={localFilteredFolders} localFilteredFiles={localFilteredFiles}
                  groupedGalleryFiles={groupedGalleryFiles} handleFolderClick={handleFolderClick}
                  handleDropFileToFolder={handleDropFileToFolder}
                  setSelectedFile={(file) => {
                    const fileWithRole = { ...file, currentUserRole: currentFolder ? currentFolder.currentUserRole : file.currentUserRole };
                    setSelectedFile(fileWithRole);
                  }}
                  user={user}
                  currentFolderRole={currentFolder?.currentUserRole}
                  onShareClick={handleOpenShare}
                  onRenameClick={handleOpenRename}
                  onDeleteClick={handleDeleteItem}
                  onDownloadClick={handleActionMenuDownload}
                  selectedItems={selectedItems}
                  toggleSelection={toggleSelection}
                  clipboard={clipboard}
                />
              )}
            </>
          )}
        </div>

        {uploads.length > 0 && (
          <div className="fixed bottom-6 right-6 z-[300] bg-white w-80 sm:w-96 rounded-2xl 
        shadow-2xl border border-slate-200 overflow-hidden animate-in slide-in-from-bottom-8">
            <div className="bg-slate-800 p-3 flex justify-between items-center">
              <span className="text-white font-bold text-sm flex items-center gap-2">
                Процеси ({uploads.length})
              </span>
            </div>
            <div className="max-h-64 overflow-y-auto p-2 space-y-2">

              {uploads.map(u => (
                <div key={u.id} className="bg-slate-50 border border-slate-100 p-3 rounded-xl relative group">
                  <button onClick={() => u.controller.abort()}
                    className="absolute top-2 right-2 text-slate-400 hover:text-rose-500 
                bg-transparent border-none cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Скасувати">
                    <X size={16} />
                  </button>
                  <div className="flex items-center gap-3 mb-2 pr-6">
                    {u.type === 'download'
                      ? <Download size={20} className="text-emerald-500 animate-bounce shrink-0" />
                      : <CloudUpload size={20} className="text-indigo-500 animate-pulse shrink-0" />
                    }
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 truncate">{u.name}</p>
                      <div className="flex justify-between text-[10px] text-slate-500 mt-0.5 font-medium">
                        <span>{formatBytes(u.loaded)} з {formatBytes(u.total)}</span>
                        <span className={`${u.type === 'download' ? 'text-emerald-600' : 'text-indigo-600'}`}>
                          {u.progress === 100 && u.type === 'upload' ? 'Шифрування...' : `~${formatETA(u.timeRemaining)}`}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden relative">
                    <div
                      className={`${u.type === 'download' ? 'bg-emerald-500' : 'bg-indigo-600'} 
                      h-1.5 rounded-full transition-all duration-300 ease-out`}
                      style={{ width: `${u.progress}%` }}
                    ></div>
                    {u.progress === 100 && u.type === 'upload' && (
                      <div className="absolute top-0 left-0 w-full h-full bg-white/40 animate-pulse"></div>
                    )}
                  </div>
                </div>
              ))}

            </div>
          </div>
        )}
      </main>

      {itemToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[150] p-4"
          onMouseDown={() => setItemToDelete(null)}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95"
            onMouseDown={(e) => e.stopPropagation()}>
            <div className="p-6 border-b border-rose-100 bg-rose-50/50 flex justify-between items-center">
              <h3 className="font-black text-xl text-rose-600 flex items-center gap-2">
                <Trash2 size={24} /> Підтвердження
              </h3>
              <button onClick={() => setItemToDelete(null)}
                className="p-1 hover:bg-rose-100 text-rose-500 
              rounded-full border-none bg-transparent transition-colors"><X size={20} />
              </button>
            </div>
            <div className="p-6">
              <p className="text-slate-700 text-base font-medium mb-6">
                {itemToDelete.type === 'bulk'
                  ? `Ви дійсно хочете назавжди видалити ${itemToDelete.count} елементів?`
                  : `Ви дійсно хочете назавжди видалити ${itemToDelete.type === 'file' ? 'цей файл' : 'цю папку з усіма вкладеними файлами'}?`}
              </p>
              <div className="flex gap-3">
                <button onClick={() => setItemToDelete(null)}
                  className="flex-1 py-3 font-bold text-slate-600 bg-slate-100 rounded-xl border-none hover:bg-slate-200 transition-colors cursor-pointer">
                  Скасувати
                </button>
                <button onClick={confirmDelete}
                  className="flex-1 py-3 font-bold text-white bg-rose-600 rounded-xl border-none hover:bg-rose-700 
                transition-colors shadow-lg shadow-rose-200 cursor-pointer">
                  Видалити
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isDragActive && (
        <div className="fixed inset-0 z-[200] bg-indigo-900/60 backdrop-blur-md flex flex-col items-center 
        justify-center m-4 rounded-3xl border-4 border-dashed border-white shadow-2xl animate-in fade-in duration-200 pointer-events-none">
          <div className="bg-white p-8 rounded-full shadow-2xl mb-6 animate-bounce">
            <CloudUpload size={64} className="text-indigo-600" />
          </div>
          <h2 className="text-3xl md:text-4xl font-black text-white drop-shadow-md text-center">
            Відпустіть файли для завантаження
          </h2>
          <p className="text-indigo-100 font-bold mt-4 text-lg md:text-xl drop-shadow-md text-center bg-black/20 px-6 py-2 rounded-full">
            Додати у: {currentFolder ? `📂 ${currentFolder.name}` : 'Мій диск'}
          </p>
        </div>
      )}

      {isUploadModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-[100] p-4"
          onMouseDown={() => setIsUploadModalOpen(false)}>
          <div className="bg-white rounded-[40px] shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95"
            onMouseDown={(e) => e.stopPropagation()}>
            <div className="p-8 text-center border-b border-slate-50">
              <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center mx-auto mb-4 text-indigo-600">
                <CloudUpload size={40} />
              </div>
              <h3 className="text-2xl font-black text-slate-800">
                Завантаження файлів
              </h3>
              <p className="text-slate-400 font-bold text-sm mt-2">
                Оберіть файли або перетягніть їх сюди
              </p>
            </div>

            <div className="p-8">
              <div
                onClick={() => document.querySelector('input[type="file"]').click()}
                className="border-4 border-dashed border-slate-100 hover:border-indigo-200 
                hover:bg-indigo-50/50 rounded-[32px] p-12 transition-all cursor-pointer group flex flex-col items-center"
              >
                <div className="p-4 bg-white rounded-2xl shadow-sm mb-4 group-hover:scale-110 transition-transform">
                  <ImageIcon className="text-indigo-500" size={32} />
                </div>
                <span className="text-slate-600 font-black text-lg">
                  Натисніть для вибору
                </span>
                <span className="text-slate-400 font-bold text-xs mt-1">
                  Максимальний розмір: 1 ГБ
                </span>
              </div>

              <button onClick={() => setIsUploadModalOpen(false)}
                className="w-full mt-8 py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black rounded-2xl transition-colors border-none">
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}

      <PreviewModal selectedFile={selectedFile}
        setSelectedFile={setSelectedFile}
        onClose={() => setSelectedFile(null)}
        user={user}
        onShareClick={() => handleOpenShare(selectedFile, 'file')}
        onDelete={(id) => handleDeleteItem(id, 'file')}
        onDownload={handleDownload} fetchMyStorage={fetchMyStorage}
        showToast={showToast} />
      <ShareModal isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        selectedItem={itemToShare}
        shareItemType={shareItemType}
        user={user}
        contacts={contacts}
        fetchMyStorage={fetchMyStorage}
        showToast={showToast} />

      {isRenameModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[80] p-4"
          onMouseDown={() => setIsRenameModalOpen(false)}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden"
            onMouseDown={(e) => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-black text-xl text-slate-800 flex items-center gap-2">
                <Edit2 className="text-indigo-500" /> Перейменувати
              </h3>
              <button onClick={() => setIsRenameModalOpen(false)}
                className="p-1 hover:bg-slate-200 rounded-full border-none bg-transparent"><X size={20} />
              </button>
            </div>
            <form onSubmit={submitRename} className="p-6 space-y-6">
              <div><label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">
                Нова назва
              </label>
                <input autoFocus type="text" required value={renameInput}
                  onChange={e => setRenameInput(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl outline-none font-medium" /></div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setIsRenameModalOpen(false)}
                  className="flex-1 py-3 font-bold text-slate-600 bg-slate-100 rounded-xl border-none hover:bg-slate-200">
                  Скасувати
                </button>
                <button type="submit" className="flex-1 py-3 font-bold text-white bg-indigo-600 rounded-xl border-none hover:bg-indigo-700">
                  Зберегти
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCreateFolderModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[80] p-4"
          onMouseDown={() => setIsCreateFolderModalOpen(false)}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden"
            onMouseDown={(e) => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50"><h3
              className="font-black text-xl text-slate-800 flex items-center gap-2"><FolderPlus
                className="text-indigo-500" /> Створити папку</h3><button onClick={() => setIsCreateFolderModalOpen(false)}
                  className="p-1 hover:bg-slate-200 rounded-full border-none bg-transparent"><X size={20} /></button></div>
            <form onSubmit={handleCreateFolder} className="p-6 space-y-6">
              <div><label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">Назва папки</label>
                <input autoFocus type="text" required value={newFolderName} onChange={e => setNewFolderName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl outline-none font-medium" /></div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setIsCreateFolderModalOpen(false)}
                  className="flex-1 py-3 font-bold text-slate-600 bg-slate-100 rounded-xl border-none hover:bg-slate-200">
                  Скасувати
                </button>
                <button type="submit"
                  className="flex-1 py-3 font-bold text-white bg-indigo-600 rounded-xl border-none hover:bg-indigo-700">
                  Створити
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ProfileModal isOpen={isSettingsModalOpen} onClose={() =>
        setIsSettingsModalOpen(false)} user={user} setUser={setUser} showToast={showToast} />
      {toast &&
        <div className="fixed bottom-10 left-1/2 transform -translate-x-1/2 z-[250] bg-[#1a1a1a] 
      text-white px-6 py-3.5 rounded-full flex items-center gap-3">
          <CheckCircle className={toast.type === 'error' ? "text-rose-500" : "text-[#00d084]"} size={20} />
          <span className="font-bold text-sm">{toast.message}
          </span>
        </div>}
    </div>
  );
}