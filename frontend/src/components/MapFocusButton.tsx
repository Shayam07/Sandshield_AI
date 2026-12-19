import React from 'react';
import { MapPin } from 'lucide-react';
import type { MapFocusTarget } from '../types';

interface MapFocusButtonProps {
 target: MapFocusTarget | null;
 onViewOnMap: (target: MapFocusTarget) => void;
 label?: string;
 className?: string;
}

export const MapFocusButton: React.FC<MapFocusButtonProps> = ({
 target,
 onViewOnMap,
 label = 'View on map',
 className = '',
}) => {
 return (
 <button
 type="button"
 disabled={!target}
 title={
 target
 ? 'Open this record on the Tamil Nadu surveillance map'
 : 'Valid coordinates are unavailable for this record'
 }
 onClick={(event) => {
 event.stopPropagation();
 if (target) onViewOnMap(target);
 }}
 className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#c8d5d1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1f6a5a] hover:border-[#6ea99a] hover:bg-[#edf5f2] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-[#c8d5d1] disabled:hover:bg-white ${className}`}
 >
 <MapPin className="w-3.5 h-3.5" />
 {label}
 </button>
 );
};
