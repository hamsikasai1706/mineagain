import React, { useState } from 'react';
import {
  Briefcase,
  CreditCard,
  FileText,
  Glasses,
  KeyRound,
  Package,
  PawPrint,
  Shirt,
  Smartphone,
  Watch,
} from 'lucide-react';
import { ItemCategory } from '../types/mineagain';

interface ItemPhotoProps {
  src?: string;
  alt: string;
  category: ItemCategory;
  className?: string;
}

function getCategoryIcon(category: ItemCategory) {
  switch (category) {
    case 'Electronics':
      return Smartphone;
    case 'Wallet & Cards':
      return CreditCard;
    case 'Keys':
      return KeyRound;
    case 'Bags & Luggage':
      return Briefcase;
    case 'Jewelry & Watches':
      return Watch;
    case 'Documents & ID':
      return FileText;
    case 'Eyewear':
      return Glasses;
    case 'Clothing':
      return Shirt;
    case 'Pets':
      return PawPrint;
    default:
      return Package;
  }
}

export const ItemPhoto: React.FC<ItemPhotoProps> = ({
  src,
  alt,
  category,
  className = 'w-full h-48',
}) => {
  const [failed, setFailed] = useState(false);
  const Icon = getCategoryIcon(category);

  const isSafeSrc =
    Boolean(src) &&
    !failed &&
    (src!.startsWith('/') || src!.startsWith('https://') || src!.startsWith('http://'));

  if (!isSafeSrc) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#F5A9D6]/30 via-[#DCC5FA]/35 to-[#A9D9F5]/35 flex flex-col items-center justify-center text-[#29243D]/70 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className="w-8 h-8 mb-2 stroke-[1.6]" />
        <span className="text-xs font-medium tracking-tight text-[#6E6882] px-3 text-center truncate max-w-full">
          {category}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
      loading="lazy"
    />
  );
};
