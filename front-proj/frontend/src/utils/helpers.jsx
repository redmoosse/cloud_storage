import React from 'react';
import { FileText, Image as ImageIcon, Film, Music, Archive } from 'lucide-react';

// 1. Форматування розміру (Оригінальна)
/**
 * @file helpers.jsx
 * @brief Utility functions for formatting file sizes, dates, initials, and selecting file icons.
 */

/**
 * @brief Formats a byte count into a human-readable string (B, KB, MB, GB).
 * @param {number} bytes - Size in bytes.
 * @returns {string} Formatted size string.
 */
export const formatBytes = (bytes) => {
  if (bytes === 0) return '0 B'; 
  const k = 1024; 
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// 2. Форматування дати (Оригінальна)
/**
 * @brief Formats an ISO date string into a localized date and time string.
 * @param {string} dateString - Date string.
 * @returns {string} Localized date and time.
 */
export const formatDateTime = (dateString) => {
  if (!dateString) return 'Невідомо';
  return new Date(dateString).toLocaleString('uk-UA', { 
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' 
  });
};

// 3. Отримання розширення файлу (Оригінальна)
/**
 * @brief Returns the uppercase file extension from a filename.
 * @param {string} filename - File name.
 * @returns {string} File extension or empty string.
 */
export const getFileExtension = (filename) => {
  if (!filename) return 'FILE';
  const parts = filename.split('.');
  return parts.length > 1 ? parts.pop().toUpperCase() : 'FILE';
};

// 4. Літера для аватарки (Оригінальна - приймає name та email)
/**
 * @brief Returns the first letter of a user's name or email for a text avatar.
 * @param {string} name - User name.
 * @param {string} email - User email.
 * @returns {string} Uppercase initial letter.
 */
export const getAvatarLetter = (name, email) => {
  return name ? name.charAt(0).toUpperCase() : (email ? email.charAt(0).toUpperCase() : 'U');
};

// 5. Оновлені іконки (Ваша основа + додано Music та Archive)
/**
 * @brief Returns a React icon component matching the file's MIME type or extension.
 * @param {string} [mimeType=''] - File MIME type.
 * @param {string} [fileName=''] - File name.
 * @returns {JSX.Element} File icon component.
 */
export const getFileIcon = (mimeType = '', fileName = '') => {
  // Дістаємо розширення
  const ext = fileName ? fileName.toLowerCase().split('.').pop() : '';
  
  // СУВОРА ПЕРЕВІРКА: Дивимось тільки на розширення!
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)) 
    return <ImageIcon className="text-emerald-500 shrink-0" size={20} />;
    
  if (['mp4', 'webm', 'ogg', 'mov', 'mkv', 'avi'].includes(ext)) 
    return <Film className="text-indigo-500 shrink-0" size={20} />;
    
  if (['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(ext)) 
    return <Music className="text-sky-500 shrink-0" size={20} />;
    
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) 
    return <Archive className="text-amber-500 shrink-0" size={20} />;
    
  if (['pdf', 'doc', 'docx', 'txt', 'csv', 'js', 'py'].includes(ext)) 
    return <FileText className="text-rose-500 shrink-0" size={20} />;
    
  // Якщо розширення взагалі невідоме або стерте:
  return <FileText className="text-slate-400 shrink-0" size={20} />;
};