import React, { useState, useMemo, useRef } from 'react';
import {
  Users,
  Search,
  Plus,
  Upload,
  Building2,
  Mail,
  Briefcase,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  X,
  Edit3,
  Power,
  DoorOpen,
  Trash2,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { getAssetsForFaculty } from '../utils/employeeMatching';
import { compressImageFileToDataUrl } from '../utils/imageCompressor';
import FacultyAvatar from '../components/common/FacultyAvatar';
import FacultyProfileModal from '../components/faculty/FacultyProfileModal';

export default function FacultyPage() {
  const {
    faculty = [],
    facultyLoading,
    assets = [],
    rooms = [],
    refreshFaculty,
    createFaculty,
    toggleFacultyStatus,
    uploadFacultyPhoto,
    deleteFaculty,
    createRoom,
    updateRoom,
    deleteRoom
  } = useApp();
  const { currentUser } = useAuth();

  const isAdmin = currentUser?.role === 'Admin';
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [deptFilter, setDeptFilter] = useState('all');

  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [roomModalOpen, setRoomModalOpen] = useState(false);

  // Add Faculty form state
  const [newFaculty, setNewFaculty] = useState({
    facultyId: '',
    fullName: '',
    department: '',
    designation: '',
    email: ''
  });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  // Quick photo upload state (card-level Upload Photo button opens preview modal directly)
  const [quickPhotoFaculty, setQuickPhotoFaculty] = useState(null);
  const quickFileRef = useRef(null);
  const [quickPreview, setQuickPreview] = useState(null); // { dataUrl, fileName, mimeType }
  const [quickUploading, setQuickUploading] = useState(false);
  const [pageBanner, setPageBanner] = useState(null);

  // Room manager state
  const [newRoomForm, setNewRoomForm] = useState({ name: '', building: '', department: '', capacity: '' });
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editingRoomName, setEditingRoomName] = useState('');
  const [roomError, setRoomError] = useState('');
  const [roomBusy, setRoomBusy] = useState(false);

  const distinctDepts = useMemo(() => {
    const set = new Set();
    faculty.forEach(f => {
      if (f.department && f.department.trim()) set.add(f.department.trim());
    });
    return Array.from(set).sort();
  }, [faculty]);

  const filteredFaculty = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faculty.filter(f => {
      if (statusFilter === 'active' && f.isActive === false) return false;
      if (statusFilter === 'inactive' && f.isActive !== false) return false;
      if (deptFilter !== 'all' && (f.department || '') !== deptFilter) return false;
      if (!q) return true;
      return (
        (f.fullName || '').toLowerCase().includes(q) ||
        (f.facultyId || '').toLowerCase().includes(q) ||
        (f.department || '').toLowerCase().includes(q) ||
        (f.designation || '').toLowerCase().includes(q) ||
        (f.email || '').toLowerCase().includes(q) ||
        (Array.isArray(f.aliases) && f.aliases.some(al => al.toLowerCase().includes(q)))
      );
    });
  }, [faculty, searchQuery, statusFilter, deptFilter]);

  const handleCreateFaculty = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!newFaculty.fullName.trim()) {
      setFormError('Full name is required.');
      return;
    }
    setCreating(true);
    const res = await createFaculty(newFaculty);
    setCreating(false);
    if (res.ok) {
      setNewFaculty({ facultyId: '', fullName: '', department: '', designation: '', email: '' });
      setAddModalOpen(false);
      setPageBanner({ type: 'success', message: `Faculty member "${res.data.fullName}" added.` });
    } else {
      setFormError(res.raw?.message || res.error || 'Could not add faculty record.');
    }
  };

  const handleQuickPhotoTrigger = (fac, e) => {
    e.stopPropagation();
    setQuickPhotoFaculty(fac);
    setQuickPreview(null);
    setPageBanner(null);
    setTimeout(() => quickFileRef.current?.click(), 10);
  };

  const handleQuickFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !quickPhotoFaculty) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setPageBanner({ type: 'error', message: 'Only JPG, JPEG, PNG, and WEBP images are supported.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPageBanner({ type: 'error', message: 'Image size must be 5 MB or less.' });
      return;
    }
    try {
      const { dataUrl, mimeType } = await compressImageFileToDataUrl(file);
      setQuickPreview({
        dataUrl,
        fileName: file.name,
        mimeType: mimeType || file.type
      });
    } catch (err) {
      setPageBanner({ type: 'error', message: err.message || 'Could not process image.' });
    }
  };

  const handleDeleteFacultyCard = async (fac, assignedCount, e) => {
    e.stopPropagation();
    if (assignedCount > 0) {
      setPageBanner({
        type: 'error',
        message: `Cannot delete ${fac.fullName} because ${assignedCount} asset(s) are still assigned. Please unassign or reassign them first.`
      });
      return;
    }
    if (!window.confirm(`Delete ${fac.fullName} (${fac.facultyId})?`)) return;
    const res = await deleteFaculty(fac.facultyId || fac.id);
    if (res.ok) {
      setPageBanner({ type: 'success', message: `${fac.fullName} removed.` });
    } else {
      setPageBanner({ type: 'error', message: res.raw?.message || res.error || 'Could not delete faculty.' });
    }
  };

  const handleSaveQuickPreview = async () => {
    if (!quickPhotoFaculty || !quickPreview) return;
    setQuickUploading(true);
    const res = await uploadFacultyPhoto(quickPhotoFaculty.facultyId || quickPhotoFaculty.id, quickPreview);
    setQuickUploading(false);
    if (res.ok) {
      setPageBanner({
        type: 'success',
        message: `Uploaded photo for ${quickPhotoFaculty.fullName} via ${res.raw?.provider || 'cloud storage'}.`
      });
      setQuickPreview(null);
      setQuickPhotoFaculty(null);
    } else {
      setPageBanner({
        type: 'error',
        message: res.raw?.message || res.error || 'Cloud image upload failed.'
      });
      setQuickPreview(null);
      setQuickPhotoFaculty(null);
    }
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    setRoomError('');
    if (!newRoomForm.name.trim()) {
      setRoomError('Room name is required.');
      return;
    }
    setRoomBusy(true);
    const res = await createRoom(newRoomForm);
    setRoomBusy(false);
    if (res.ok) {
      setNewRoomForm({ name: '', building: '', department: '', capacity: '' });
    } else {
      setRoomError(res.raw?.message || res.error || 'Failed to add room.');
    }
  };

  const handleSaveRoomEdit = async (roomId) => {
    if (!editingRoomName.trim()) return;
    setRoomBusy(true);
    const res = await updateRoom(roomId, { name: editingRoomName.trim() });
    setRoomBusy(false);
    if (res.ok) {
      setEditingRoomId(null);
      setEditingRoomName('');
    } else {
      setRoomError(res.raw?.message || res.error || 'Failed to rename room.');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      <input
        ref={quickFileRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handleQuickFileChange}
        className="hidden"
      />

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#234937] via-[#2d5642] to-[#3f7358] text-white p-7 sm:p-9 shadow-xl shadow-[#234937]/10">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#badcc9] bg-white/15 px-3 py-1 rounded-full inline-block backdrop-blur-md">
              {isAdmin ? 'Admin Faculty & Room Governance' : 'Faculty Directory'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Faculty Management
            </h1>
            <p className="text-xs sm:text-sm text-[#d8eee1] max-w-2xl leading-relaxed">
              Manage institutional faculty profiles, upload persistent profile photos, edit departments, and inspect assigned equipment across all devices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => refreshFaculty()}
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/25 text-white flex items-center space-x-1.5 cursor-pointer"
              title="Refresh from central backend"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${facultyLoading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setRoomModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#badcc9] hover:bg-[#d8eee1] text-[#172D27] flex items-center space-x-1.5 shadow-md cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" />
                  <span>Manage Rooms ({rooms.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setAddModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-[#234937] flex items-center space-x-1.5 shadow-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Faculty</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {pageBanner && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between ${
            pageBanner.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            {pageBanner.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span className="font-semibold">{pageBanner.message}</span>
          </div>
          <button type="button" onClick={() => setPageBanner(null)} className="p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#718078]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search faculty by name, ID, department, or designation..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-[#E5EAE5] text-xs text-[#172D27] placeholder-[#718078] focus:outline-none focus:border-[#315F50] shadow-2xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-2xl bg-white border border-[#E5EAE5] text-xs font-semibold text-[#172D27] focus:outline-none focus:border-[#315F50]"
          >
            <option value="all">All Departments</option>
            {distinctDepts.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-2xl bg-white border border-[#E5EAE5] text-xs font-semibold text-[#172D27] focus:outline-none focus:border-[#315F50]"
          >
            <option value="all">All Statuses ({faculty.length})</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Faculty Grid */}
      {facultyLoading && faculty.length === 0 ? (
        <div className="py-16 text-center text-xs text-[#718078]">
          Loading faculty profiles from server...
        </div>
      ) : filteredFaculty.length === 0 ? (
        <div className="py-16 bg-white rounded-3xl border border-[#E5EAE5] text-center space-y-2 px-4">
          <Users className="w-10 h-10 text-[#315F50] mx-auto opacity-60" />
          <p className="text-sm font-bold text-[#172D27]">No matching faculty records</p>
          <p className="text-xs text-[#718078]">
            Try clearing your search filter or add a new faculty member.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFaculty.map(fac => {
            const facAssets = getAssetsForFaculty(assets, fac);
            return (
              <div
                key={fac.facultyId || fac.id}
                onClick={() => setSelectedFaculty(fac)}
                className={`p-5 rounded-3xl bg-white border transition-all cursor-pointer flex flex-col justify-between gap-4 hover:shadow-md hover:border-[#315F50]/60 ${
                  fac.isActive === false ? 'border-slate-200 opacity-75' : 'border-[#E5EAE5]'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Row: Circular Photo + Name + Status */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <FacultyAvatar photoUrl={fac.photoUrl} name={fac.fullName} size="lg" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono font-bold text-[#315F50] bg-[#E6EFE8] px-2 py-0.5 rounded-full inline-block">
                          {fac.facultyId}
                        </span>
                        <h3 className="text-sm font-extrabold text-[#172D27] truncate mt-1">
                          {fac.fullName}
                        </h3>
                        {fac.designation && (
                          <p className="text-[11px] text-[#718078] truncate flex items-center space-x-1">
                            <Briefcase className="w-3 h-3 flex-shrink-0 text-[#315F50]" />
                            <span className="truncate">{fac.designation}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold flex-shrink-0 ${
                        fac.isActive !== false
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {fac.isActive !== false ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {/* Metadata */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                    <div className="p-2.5 rounded-xl bg-[#F7F9F6] border border-[#E5EAE5]">
                      <span className="text-[10px] font-bold text-[#718078] uppercase block">
                        Department
                      </span>
                      <span className="font-bold text-[#172D27] truncate block mt-0.5">
                        {fac.department || <span className="italic text-[#718078] font-normal">Editable</span>}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#F7F9F6] border border-[#E5EAE5]">
                      <span className="text-[10px] font-bold text-[#718078] uppercase block">
                        Assigned Assets
                      </span>
                      <span className="font-extrabold text-[#315F50] mt-0.5 flex items-center space-x-1">
                        <Laptop className="w-3 h-3" />
                        <span>{facAssets.length} item{facAssets.length !== 1 ? 's' : ''}</span>
                      </span>
                    </div>
                  </div>

                  {fac.email && (
                    <p className="text-[11px] text-[#718078] flex items-center space-x-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-[#315F50] flex-shrink-0" />
                      <span className="truncate">{fac.email}</span>
                    </p>
                  )}
                </div>

                {/* Card Actions Footer */}
                <div className="pt-3 border-t border-[#E5EAE5] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#315F50] hover:underline">
                    View Profile &amp; Assets &rarr;
                  </span>

                  {isAdmin && (
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={(e) => handleQuickPhotoTrigger(fac, e)}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-[#E6EFE8] hover:bg-[#315F50] text-[#315F50] hover:text-white transition-colors flex items-center space-x-1 cursor-pointer"
                        title="Upload or replace profile photo"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Upload Photo</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFacultyStatus(fac.facultyId || fac.id, fac.isActive === false);
                        }}
                        className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                          fac.isActive !== false
                            ? 'border-slate-200 text-[#718078] hover:text-amber-600 hover:bg-amber-50'
                            : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                        }`}
                        title={fac.isActive !== false ? 'Deactivate faculty' : 'Activate faculty'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleDeleteFacultyCard(fac, facAssets.length, e)}
                        className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                          facAssets.length > 0
                            ? 'border-slate-200 text-slate-300 hover:text-amber-600 hover:bg-amber-50'
                            : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                        }`}
                        title={
                          facAssets.length > 0
                            ? `Cannot delete while ${facAssets.length} asset(s) are assigned`
                            : `Delete ${fac.fullName}`
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Photo Preview Confirmation Modal (before saving to cloud storage) */}
      {quickPreview && quickPhotoFaculty && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#E5EAE5] overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#172D27]">Preview Profile Photo</h3>
              <button
                type="button"
                onClick={() => {
                  setQuickPreview(null);
                  setQuickPhotoFaculty(null);
                }}
                className="p-1.5 rounded-xl text-[#718078] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col items-center space-y-3 py-2">
              <FacultyAvatar photoUrl={quickPreview.dataUrl} name={quickPhotoFaculty.fullName} size="xl" />
              <div className="text-center">
                <p className="text-sm font-extrabold text-[#172D27]">{quickPhotoFaculty.fullName}</p>
                <p className="text-[11px] text-[#718078] truncate max-w-xs">{quickPreview.fileName}</p>
              </div>
            </div>
            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-[#E5EAE5]">
              <button
                type="button"
                disabled={quickUploading}
                onClick={() => {
                  setQuickPreview(null);
                  setQuickPhotoFaculty(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#718078] hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={quickUploading}
                onClick={handleSaveQuickPreview}
                className="px-5 py-2 rounded-xl text-xs font-extrabold bg-[#315F50] hover:bg-[#244B3E] text-white shadow-md"
              >
                {quickUploading ? 'Uploading to Cloud...' : 'Save Photo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Faculty Modal (Admin Only) */}
      {addModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#E5EAE5] overflow-hidden">
            <div className="px-6 py-4 bg-[#F7F8F5] border-b border-[#E5EAE5] flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#172D27]">Add New Faculty Member</h3>
              <button type="button" onClick={() => setAddModalOpen(false)} className="p-1.5 rounded-xl text-[#718078]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateFaculty} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {formError}
                </div>
              )}
              <div>
                <label className="block font-bold text-[#172D27] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={newFaculty.fullName}
                  onChange={e => setNewFaculty(p => ({ ...p, fullName: e.target.value }))}
                  placeholder="e.g. Dr. Ramesh Kulkarni"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBDCD0]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#172D27] mb-1">
                    Faculty ID (Auto-generated if blank)
                  </label>
                  <input
                    type="text"
                    value={newFaculty.facultyId}
                    onChange={e => setNewFaculty(p => ({ ...p, facultyId: e.target.value }))}
                    placeholder="Leave blank to auto-generate"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBDCD0] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#172D27] mb-1">Department (Optional)</label>
                  <input
                    type="text"
                    value={newFaculty.department}
                    onChange={e => setNewFaculty(p => ({ ...p, department: e.target.value }))}
                    placeholder="e.g. ISE, CSE"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBDCD0]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#172D27] mb-1">Designation (Optional)</label>
                  <input
                    type="text"
                    value={newFaculty.designation}
                    onChange={e => setNewFaculty(p => ({ ...p, designation: e.target.value }))}
                    placeholder="e.g. Professor"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBDCD0]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#172D27] mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={newFaculty.email}
                    onChange={e => setNewFaculty(p => ({ ...p, email: e.target.value }))}
                    placeholder="e.g. name@college.edu"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBDCD0]"
                  />
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-3 border-t border-[#E5EAE5]">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-[#718078] hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl font-extrabold bg-[#315F50] hover:bg-[#244B3E] text-white shadow-md"
                >
                  {creating ? 'Saving...' : 'Create Faculty Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Room Management Modal (Admin Only) */}
      {roomModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-5 flex justify-center items-start">
          <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-[#E5EAE5] flex flex-col max-h-[calc(100vh-2.5rem)] min-h-0 my-auto">
            <div className="px-6 py-4 bg-[#F7F8F5] border-b border-[#E5EAE5] flex items-center justify-between rounded-t-3xl flex-shrink-0">
              <div>
                <h3 className="text-base font-extrabold text-[#172D27]">Manage Rooms &amp; Labs</h3>
                <p className="text-[11px] text-[#718078]">
                  Create or rename rooms. Asset counts update dynamically from live records.
                </p>
              </div>
              <button type="button" onClick={() => setRoomModalOpen(false)} className="p-1.5 rounded-xl text-[#718078]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0 text-xs">
              {roomError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {roomError}
                </div>
              )}

              <form onSubmit={handleCreateRoom} className="p-4 rounded-2xl bg-[#F7F9F6] border border-[#CBDCD0] space-y-3">
                <span className="font-extrabold text-[#172D27] block">Add New Room</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={newRoomForm.name}
                    onChange={e => setNewRoomForm(p => ({ ...p, name: e.target.value }))}
                    placeholder="Room Name (e.g. Room 204)"
                    className="px-3 py-2 rounded-xl border border-[#CBDCD0] bg-white"
                  />
                  <input
                    type="text"
                    value={newRoomForm.department}
                    onChange={e => setNewRoomForm(p => ({ ...p, department: e.target.value }))}
                    placeholder="Department (optional)"
                    className="px-3 py-2 rounded-xl border border-[#CBDCD0] bg-white"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={roomBusy}
                    className="px-4 py-2 rounded-xl font-extrabold bg-[#315F50] hover:bg-[#244B3E] text-white"
                  >
                    {roomBusy ? 'Adding...' : '+ Add Room'}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {rooms.map(room => (
                  <div
                    key={room.id || room.name}
                    className="p-3 rounded-2xl bg-white border border-[#E5EAE5] flex items-center justify-between gap-2"
                  >
                    {editingRoomId === (room.roomId || room.id) ? (
                      <div className="flex items-center space-x-2 flex-1">
                        <input
                          type="text"
                          value={editingRoomName}
                          onChange={e => setEditingRoomName(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-xl border border-[#315F50]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRoomEdit(room.roomId || room.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#315F50] text-white font-bold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRoomId(null)}
                          className="px-2 py-1.5 rounded-xl text-[#718078]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <span className="font-bold text-[#172D27] block truncate">{room.name}</span>
                          <span className="text-[10px] text-[#718078]">
                            {room.assetCount} Asset{room.assetCount !== 1 ? 's' : ''}
                            {room.department ? ` • ${room.department}` : ''}
                          </span>
                        </div>
                        {!room.derivedFromAssets && (
                          <div className="flex items-center space-x-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRoomId(room.roomId || room.id);
                                setEditingRoomName(room.name);
                              }}
                              className="p-1.5 rounded-lg text-[#718078] hover:text-[#315F50] hover:bg-[#E6EFE8]"
                              title="Rename Room"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRoom(room.roomId || room.id)}
                              className="p-1.5 rounded-lg text-[#718078] hover:text-rose-600 hover:bg-rose-50"
                              title="Delete Managed Room"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Faculty Profile & Photo Upload Modal */}
      <FacultyProfileModal
        isOpen={Boolean(selectedFaculty)}
        onClose={() => setSelectedFaculty(null)}
        faculty={selectedFaculty}
      />
    </div>
  );
}
