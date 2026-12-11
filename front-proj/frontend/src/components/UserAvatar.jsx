import React from 'react';
import { getAvatarLetter } from '../utils/helpers';

/**
 * @file UserAvatar.jsx
 * @brief User avatar component supporting profile images or fallback initials.
 */

/**
 * @brief Renders a user avatar.
 * @param {Object} props - Component props.
 * @param {Object} props.userData - User data object.
 * @param {string} [props.size='w-8 h-8'] - Tailwind CSS size classes.
 * @returns {JSX.Element}
 */
export default function UserAvatar({ userData, size = "w-8 h-8" }) {
  return (
    <div className={`${size} rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold shadow-sm overflow-hidden shrink-0`}>
      {userData?.avatarUrl ? 
      <img 
      src={userData.avatarUrl} 
      alt="Avatar" 
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover" 
/> : getAvatarLetter(userData?.firstName, userData?.email)}
    </div>
  );
}