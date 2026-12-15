import React, { useState } from 'react';

function getInitials(name = '') {
  const parts = String(name || '')
    .replace(/^(dr\.?|prof\.?|mr\.?|ms\.?|mrs\.?)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export default function FacultyAvatar({
  photoUrl = '',
  name = '',
  size = 'md',
  className = ''
}) {
  const [imgError, setImgError] = useState(false);

  const sizeMap = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-xs',
    lg: 'w-14 h-14 text-base',
    xl: 'w-20 h-20 text-xl'
  };

  const dims = sizeMap[size] || sizeMap.md;
  const showImage = Boolean(photoUrl && !imgError);

  if (showImage) {
    return (
      <img
        src={photoUrl}
        alt={name || 'Faculty photo'}
        onError={() => setImgError(true)}
        className={`${dims} rounded-full object-cover object-top border border-[#CBDCD0] bg-[#E6EFE8] flex-shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-full bg-[#315F50] text-white font-extrabold flex items-center justify-center flex-shrink-0 border border-[#A9C7B5]/40 select-none ${className}`}
      aria-label={name || 'Faculty avatar'}
    >
      {getInitials(name)}
    </div>
  );
}
