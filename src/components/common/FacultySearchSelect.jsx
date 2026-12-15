import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, ChevronDown, Check, X, UserX } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import FacultyAvatar from './FacultyAvatar';

/**
 * Reusable searchable faculty dropdown backed dynamically by the central faculty database.
 * Saves the selected faculty's unique DB ID (facultyId) and profile metadata with the parent form.
 */
export default function FacultySearchSelect({
  valueId = '',
  valueName = '',
  onChange,
  includeUnassigned = true,
  unassignedLabel = 'Unassigned',
  placeholder = 'Search and select faculty...',
  disabled = false,
  className = ''
}) {
  const { faculty = [], facultyLoading, refreshFaculty } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (faculty.length === 0 && !facultyLoading) {
      refreshFaculty().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else if (!open) {
      setQuery('');
    }
  }, [open]);

  const selectedFaculty = useMemo(() => {
    if (!valueId && !valueName) return null;
    if (valueId) {
      const byId = faculty.find(
        f => (f.facultyId || f.id || '').toLowerCase() === String(valueId).toLowerCase()
      );
      if (byId) return byId;
    }
    if (valueName) {
      const clean = String(valueName).trim().toLowerCase();
      if (clean === 'unassigned' || clean === 'unassigned pool') return null;
      return faculty.find(
        f =>
          f.fullName?.toLowerCase() === clean ||
          (Array.isArray(f.aliases) && f.aliases.some(al => al.toLowerCase() === clean))
      ) || null;
    }
    return null;
  }, [faculty, valueId, valueName]);

  const filteredFaculty = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = faculty.filter(f => {
      if (f.isActive === false) {
        return selectedFaculty && f.facultyId === selectedFaculty.facultyId;
      }
      return true;
    });
    if (!q) return list;
    return list.filter(
      f =>
        (f.fullName || '').toLowerCase().includes(q) ||
        (f.facultyId || '').toLowerCase().includes(q) ||
        (f.department || '').toLowerCase().includes(q) ||
        (f.designation || '').toLowerCase().includes(q) ||
        (Array.isArray(f.aliases) && f.aliases.some(al => al.toLowerCase().includes(q)))
    );
  }, [faculty, query, selectedFaculty]);

  const handleSelect = (fac) => {
    if (disabled) return;
    onChange(fac || null);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Trigger displaying selected faculty photo & full name */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen(prev => !prev)}
        className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition-colors ${
          disabled
            ? 'bg-slate-100 border-[#CBDCD0] text-slate-400 cursor-not-allowed'
            : open
            ? 'bg-white border-[#315F50] ring-2 ring-[#315F50]/20 text-[#172D27]'
            : 'bg-white border-[#CBDCD0] hover:border-[#315F50] text-[#172D27] cursor-pointer'
        }`}
      >
        {selectedFaculty ? (
          <div className="flex items-center space-x-2.5 min-w-0 flex-1">
            <FacultyAvatar
              photoUrl={selectedFaculty.photoUrl}
              name={selectedFaculty.fullName}
              size="xs"
            />
            <div className="min-w-0 flex-1">
              <span className="font-bold text-[#172D27] block truncate">
                {selectedFaculty.fullName}
              </span>
              {(selectedFaculty.department || selectedFaculty.designation) && (
                <span className="text-[10px] text-[#718078] block truncate">
                  {[selectedFaculty.designation, selectedFaculty.department].filter(Boolean).join(' • ')}
                </span>
              )}
            </div>
            <span className="text-[10px] font-mono text-[#315F50] bg-[#E6EFE8] px-2 py-0.5 rounded-md flex-shrink-0">
              {selectedFaculty.facultyId}
            </span>
          </div>
        ) : valueName && valueName.toLowerCase() !== 'unassigned' ? (
          <div className="flex items-center space-x-2.5 min-w-0 flex-1">
            <FacultyAvatar name={valueName} size="xs" />
            <span className="font-bold text-[#172D27] truncate">{valueName}</span>
          </div>
        ) : (
          <div className="flex items-center space-x-2 text-[#718078] min-w-0 flex-1">
            <UserX className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <span className="truncate font-medium">
              {includeUnassigned ? unassignedLabel : placeholder}
            </span>
          </div>
        )}

        <div className="flex items-center space-x-1 flex-shrink-0">
          {!disabled && (selectedFaculty || (valueName && valueName.toLowerCase() !== 'unassigned')) && includeUnassigned && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                handleSelect(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.stopPropagation();
                  handleSelect(null);
                }
              }}
              className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
              title="Clear selection (Unassigned)"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-[#718078] transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Searchable Dropdown Popover */}
      {open && !disabled && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-2xl border border-[#CBDCD0] shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Live Search Input */}
          <div className="p-2.5 border-b border-[#E5EAE5] bg-[#F7F8F5]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#718078] absolute left-3 top-2.5" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type faculty name or department..."
                className="w-full pl-8 pr-7 py-2 rounded-xl border border-[#CBDCD0] bg-white text-xs text-[#172D27] placeholder-[#718078] focus:outline-none focus:border-[#315F50]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-[#F0F4F1]">
            {includeUnassigned && (!query || unassignedLabel.toLowerCase().includes(query.toLowerCase())) && (
              <button
                type="button"
                onClick={() => handleSelect(null)}
                className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between hover:bg-[#F7F9F6] transition-colors cursor-pointer ${
                  !selectedFaculty ? 'bg-[#E6EFE8]/60 font-bold text-[#315F50]' : 'text-[#718078]'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center flex-shrink-0 border border-slate-200">
                    <UserX className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="block font-bold text-[#172D27]">{unassignedLabel}</span>
                    <span className="block text-[10px] text-[#718078]">Leave equipment in available pool</span>
                  </div>
                </div>
                {!selectedFaculty && <Check className="w-4 h-4 text-[#315F50]" />}
              </button>
            )}

            {facultyLoading && faculty.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#718078]">
                Loading faculty directory...
              </div>
            ) : filteredFaculty.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#718078]">
                No faculty members match "{query}".
              </div>
            ) : (
              filteredFaculty.map(fac => {
                const isSelected = selectedFaculty?.facultyId === fac.facultyId;
                return (
                  <button
                    key={fac.facultyId || fac.id}
                    type="button"
                    onClick={() => handleSelect(fac)}
                    className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between gap-2 hover:bg-[#F7F9F6] transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#E6EFE8]/70' : ''
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                      <FacultyAvatar photoUrl={fac.photoUrl} name={fac.fullName} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-bold text-[#172D27] truncate">{fac.fullName}</span>
                          {fac.isActive === false && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600">
                              Inactive
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#718078] block truncate">
                          {[fac.designation, fac.department].filter(Boolean).join(' • ') || fac.facultyId}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 flex-shrink-0">
                      <span className="text-[10px] font-mono text-[#718078]">{fac.facultyId}</span>
                      {isSelected && <Check className="w-4 h-4 text-[#315F50]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
