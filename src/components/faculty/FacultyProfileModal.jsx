import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  Trash2,
  Laptop,
  Mail,
  Building2,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Save,
  MapPin,
  Shield
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { getAssetsForFaculty } from '../../utils/employeeMatching';
import { compressImageFileToDataUrl } from '../../utils/imageCompressor';
import FacultyAvatar from '../common/FacultyAvatar';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export default function FacultyProfileModal({ isOpen, onClose, faculty: initialFaculty }) {
  const {
    faculty: facultyList = [],
    assets = [],
    updateFaculty,
    uploadFacultyPhoto,
    removeFacultyPhoto,
    deleteFaculty
  } = useApp();
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'Admin';

  // Always read the latest synced faculty record
  const currentFaculty = facultyList.find(
    f => initialFaculty && (f.facultyId === initialFaculty.facultyId || f.id === initialFaculty.id)
  ) || initialFaculty;

  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    department: '',
    designation: '',
    email: '',
    isActive: true
  });
  const [savingDetails, setSavingDetails] = useState(false);

  // Photo preview before saving
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [selectedFileMeta, setSelectedFileMeta] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'success', message: string }
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (currentFaculty) {
      setFormData({
        fullName: currentFaculty.fullName || '',
        department: currentFaculty.department || '',
        designation: currentFaculty.designation || '',
        email: currentFaculty.email || '',
        isActive: currentFaculty.isActive !== false
      });
      setPreviewDataUrl('');
      setSelectedFileMeta(null);
      setFeedback(null);
      setEditing(false);
    }
  }, [currentFaculty?.facultyId, isOpen]);

  if (!isOpen || !currentFaculty) return null;

  const assignedAssets = getAssetsForFaculty(assets, currentFaculty);

  const [deletingFaculty, setDeletingFaculty] = useState(false);

  const handleFileSelect = async (e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setFeedback({
        type: 'error',
        message: 'Unsupported format. Please select a JPG, JPEG, PNG, or WEBP image.'
      });
      return;
    }

    if (file.size > MAX_BYTES) {
      setFeedback({
        type: 'error',
        message: 'Image size exceeds 5 MB. Please choose a smaller photo.'
      });
      return;
    }

    try {
      const { dataUrl, mimeType } = await compressImageFileToDataUrl(file);
      setPreviewDataUrl(dataUrl);
      setSelectedFileMeta({
        fileName: file.name,
        mimeType: mimeType || file.type
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not process image.' });
    }
  };

  const handleDeleteFaculty = async () => {
    if (assignedAssets.length > 0) {
      setFeedback({
        type: 'error',
        message: `Cannot delete ${currentFaculty.fullName} because ${assignedAssets.length} asset(s) are still assigned. Please unassign or reassign them first.`
      });
      return;
    }
    if (!window.confirm(`Delete ${currentFaculty.fullName} (${currentFaculty.facultyId}) permanently?`)) {
      return;
    }
    setDeletingFaculty(true);
    setFeedback(null);
    const res = await deleteFaculty(currentFaculty.facultyId || currentFaculty.id);
    setDeletingFaculty(false);
    if (res.ok) {
      onClose();
    } else {
      setFeedback({
        type: 'error',
        message: res.raw?.message || res.error || 'Could not delete faculty record.'
      });
    }
  };

  const handleSavePhoto = async () => {
    if (!previewDataUrl || !selectedFileMeta) return;
    setUploadingPhoto(true);
    setFeedback(null);
    const res = await uploadFacultyPhoto(currentFaculty.facultyId || currentFaculty.id, {
      dataUrl: previewDataUrl,
      fileName: selectedFileMeta.fileName,
      mimeType: selectedFileMeta.mimeType
    });
    setUploadingPhoto(false);

    if (res.ok) {
      setPreviewDataUrl('');
      setSelectedFileMeta(null);
      setFeedback({
        type: 'success',
        message: `Profile photo saved via ${res.raw?.provider || 'cloud storage'}.`
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.raw?.message || res.error || 'Failed to upload photo to persistent cloud storage.'
      });
    }
  };

  const handleRemovePhoto = async () => {
    if (!window.confirm(`Remove profile photo for ${currentFaculty.fullName}?`)) return;
    setUploadingPhoto(true);
    setFeedback(null);
    const res = await removeFacultyPhoto(currentFaculty.facultyId || currentFaculty.id);
    setUploadingPhoto(false);
    if (res.ok) {
      setPreviewDataUrl('');
      setSelectedFileMeta(null);
      setFeedback({ type: 'success', message: 'Profile photo removed.' });
    } else {
      setFeedback({ type: 'error', message: res.raw?.message || res.error || 'Failed to remove photo.' });
    }
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setSavingDetails(true);
    setFeedback(null);
    const res = await updateFaculty(currentFaculty.facultyId || currentFaculty.id, formData);
    setSavingDetails(false);
    if (res.ok) {
      setEditing(false);
      setFeedback({ type: 'success', message: 'Faculty profile updated across all devices.' });
    } else {
      setFeedback({ type: 'error', message: res.raw?.message || res.error || 'Failed to update faculty profile.' });
    }
  };

  const displayedPhoto = previewDataUrl || currentFaculty.photoUrl || '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-5 flex justify-center items-start">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#E5EAE5] flex flex-col max-h-[calc(100vh-2.5rem)] min-h-0 my-auto animate-in fade-in zoom-in-95 duration-200 font-sans">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#234937] via-[#2d5642] to-[#3f7358] text-white flex items-center justify-between rounded-t-3xl flex-shrink-0">
          <div className="flex items-center space-x-4 min-w-0">
            <FacultyAvatar
              photoUrl={displayedPhoto}
              name={currentFaculty.fullName}
              size="lg"
              className="border-2 border-white/50 shadow-md"
            />
            <div className="min-w-0">
              <div className="flex items-center space-x-2 flex-wrap gap-1">
                <span className="text-[10px] font-mono font-bold bg-white/15 px-2.5 py-0.5 rounded-full">
                  {currentFaculty.facultyId}
                </span>
                <span
                  className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                    currentFaculty.isActive !== false
                      ? 'bg-emerald-400/25 text-emerald-100'
                      : 'bg-rose-400/25 text-rose-100'
                  }`}
                >
                  {currentFaculty.isActive !== false ? 'Active' : 'Inactive'}
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-white truncate mt-1">
                {currentFaculty.fullName}
              </h3>
              <p className="text-xs text-[#d8eee1] truncate">
                {currentFaculty.designation || 'Faculty Member'}
                {currentFaculty.department ? ` • ${currentFaculty.department}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors flex-shrink-0"
            title="Close Profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0 text-xs text-[#172D27]">
          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border flex items-start space-x-2.5 ${
                feedback.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
              ) : (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-600" />
              )}
              <span className="font-medium leading-relaxed">{feedback.message}</span>
            </div>
          )}

          {/* Admin Photo Upload / Preview Controls */}
          {isAdmin && (
            <div className="p-4 rounded-2xl bg-[#F7F9F6] border border-[#CBDCD0] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <FacultyAvatar photoUrl={displayedPhoto} name={currentFaculty.fullName} size="lg" />
                  <div>
                    <p className="font-extrabold text-[#172D27]">Profile Photo</p>
                    <p className="text-[11px] text-[#718078]">
                      JPG, JPEG, PNG or WEBP (max 5 MB) — stored via persistent cloud storage.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#315F50] hover:bg-[#244B3E] text-white flex items-center space-x-1.5 shadow-xs cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{currentFaculty.photoUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                  </button>

                  {currentFaculty.photoUrl && !previewDataUrl && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={handleRemovePhoto}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex items-center space-x-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>

              {previewDataUrl && (
                <div className="pt-3 border-t border-[#CBDCD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-2 text-[11px] text-[#315F50] font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Preview ready: {selectedFileMeta?.fileName}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => {
                        setPreviewDataUrl('');
                        setSelectedFileMeta(null);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#718078] hover:bg-slate-200/60"
                    >
                      Discard Preview
                    </button>
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={handleSavePhoto}
                      className="px-4 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs flex items-center space-x-1.5 cursor-pointer"
                    >
                      {uploadingPhoto ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Photo</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Profile Details / Edit Form */}
          <div className="p-4 rounded-2xl bg-white border border-[#E5EAE5] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs text-[#172D27] uppercase tracking-wider">
                Faculty Details
              </span>
              {isAdmin && !editing && (
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="px-3 py-1 rounded-xl text-[11px] font-bold bg-[#E6EFE8] text-[#315F50] hover:bg-[#315F50] hover:text-white transition-colors flex items-center space-x-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Edit Details</span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingFaculty}
                    onClick={handleDeleteFaculty}
                    title={
                      assignedAssets.length > 0
                        ? `Unassign ${assignedAssets.length} asset(s) before deleting`
                        : `Delete ${currentFaculty.fullName}`
                    }
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-colors flex items-center space-x-1 cursor-pointer ${
                      assignedAssets.length > 0
                        ? 'bg-slate-100 text-slate-400 border border-slate-200'
                        : 'bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{deletingFaculty ? 'Deleting...' : 'Delete'}</span>
                  </button>
                </div>
              )}
            </div>

            {editing && isAdmin ? (
              <form onSubmit={handleSaveDetails} className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#718078] mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={e => setFormData(p => ({ ...p, fullName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBDCD0] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#718078] mb-1">Department (Editable)</label>
                    <input
                      type="text"
                      value={formData.department}
                      onChange={e => setFormData(p => ({ ...p, department: e.target.value }))}
                      placeholder="e.g. ISE, CSE, ECE..."
                      className="w-full px-3 py-2 rounded-xl border border-[#CBDCD0] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#718078] mb-1">Designation (Optional)</label>
                    <input
                      type="text"
                      value={formData.designation}
                      onChange={e => setFormData(p => ({ ...p, designation: e.target.value }))}
                      placeholder="e.g. HOD & Professor"
                      className="w-full px-3 py-2 rounded-xl border border-[#CBDCD0] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#718078] mb-1">Email (Optional)</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={e => setFormData(p => ({ ...p, email: e.target.value }))}
                      placeholder="e.g. faculty@college.edu"
                      className="w-full px-3 py-2 rounded-xl border border-[#CBDCD0] text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={e => setFormData(p => ({ ...p, isActive: e.target.checked }))}
                      className="w-4 h-4 text-[#315F50] rounded"
                    />
                    <span className="font-bold text-xs text-[#172D27]">Faculty Active</span>
                  </label>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-3 py-1.5 rounded-xl font-bold text-[#718078] hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingDetails}
                      className="px-4 py-1.5 rounded-xl font-extrabold bg-[#315F50] hover:bg-[#244B3E] text-white flex items-center space-x-1"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingDetails ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F7F9F6] border border-[#E5EAE5]">
                  <span className="text-[10px] font-bold text-[#718078] uppercase flex items-center space-x-1">
                    <Building2 className="w-3 h-3 text-[#315F50]" />
                    <span>Department</span>
                  </span>
                  <span className="font-bold text-[#172D27] mt-1 block">
                    {currentFaculty.department || <span className="italic text-[#718078]">Not assigned</span>}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F9F6] border border-[#E5EAE5]">
                  <span className="text-[10px] font-bold text-[#718078] uppercase flex items-center space-x-1">
                    <Briefcase className="w-3 h-3 text-[#315F50]" />
                    <span>Designation</span>
                  </span>
                  <span className="font-bold text-[#172D27] mt-1 block">
                    {currentFaculty.designation || <span className="italic text-[#718078]">Not specified</span>}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F9F6] border border-[#E5EAE5]">
                  <span className="text-[10px] font-bold text-[#718078] uppercase flex items-center space-x-1">
                    <Mail className="w-3 h-3 text-[#315F50]" />
                    <span>Email</span>
                  </span>
                  <span className="font-bold text-[#172D27] mt-1 block truncate">
                    {currentFaculty.email || <span className="italic text-[#718078]">Not provided</span>}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F9F6] border border-[#E5EAE5]">
                  <span className="text-[10px] font-bold text-[#718078] uppercase flex items-center space-x-1">
                    <Shield className="w-3 h-3 text-[#315F50]" />
                    <span>Aliases / Short Name</span>
                  </span>
                  <span className="font-bold text-[#172D27] mt-1 block truncate">
                    {Array.isArray(currentFaculty.aliases) && currentFaculty.aliases.length > 0
                      ? currentFaculty.aliases.join(', ')
                      : <span className="italic text-[#718078]">None</span>}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Assigned Assets List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs text-[#172D27] uppercase tracking-wider flex items-center space-x-1.5">
                <Laptop className="w-4 h-4 text-[#315F50]" />
                <span>Assigned Assets ({assignedAssets.length})</span>
              </span>
            </div>

            {assignedAssets.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#F7F8F5] border border-[#E5EAE5] text-center text-[#718078]">
                No assets are currently assigned to {currentFaculty.fullName}.
              </div>
            ) : (
              <div className="space-y-2">
                {assignedAssets.map(asset => (
                  <div
                    key={asset.id}
                    className="p-3.5 rounded-2xl bg-[#F7F9F6] border border-[#CBDCD0] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono font-bold text-[11px] text-[#315F50] bg-[#E6EFE8] px-2 py-0.5 rounded-md">
                          {asset.id}
                        </span>
                        <span className="font-extrabold text-[#172D27] truncate">{asset.name}</span>
                      </div>
                      <p className="text-[11px] text-[#718078] mt-1 flex items-center space-x-2">
                        <MapPin className="w-3 h-3 text-[#315F50]" />
                        <span>{asset.labRoom || asset.location || 'Room not specified'}</span>
                        {asset.benchNumber && <span>&bull; {asset.benchNumber}</span>}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#E6EFE8] text-[#315F50] self-start sm:self-center flex-shrink-0">
                      {asset.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
