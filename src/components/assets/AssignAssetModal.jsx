import React, { useState, useMemo, useEffect } from 'react';
import { X, UserPlus, CheckCircle2, Shield, Laptop } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/apiClient';
import FacultySearchSelect from '../common/FacultySearchSelect';

export default function AssignAssetModal({ isOpen, onClose, asset: initialAsset }) {
  const { assets = [], faculty = [], rooms = [], updateAsset, addNotification } = useApp();
  const { registeredEmployees = [], registerEmployee, currentUser } = useAuth();

  const isAdmin = currentUser?.role === 'Admin';
  const isITManager = currentUser?.role === 'IT Manager';

  // Target Asset State (allows selecting from all available assets or switching)
  const [selectedAssetId, setSelectedAssetId] = useState(initialAsset?.id || (assets[0]?.id || ''));

  useEffect(() => {
    if (initialAsset?.id) {
      setSelectedAssetId(initialAsset.id);
    } else if (assets.length > 0) {
      // Prefer first available asset
      const firstAvail = assets.find(a => a.status === 'Available' || a.status === 'Unassigned');
      setSelectedAssetId(firstAvail ? firstAvail.id : assets[0].id);
    }
  }, [initialAsset, assets]);

  const targetAsset = useMemo(() => {
    return assets.find(a => a.id === selectedAssetId) || initialAsset || assets[0] || null;
  }, [assets, selectedAssetId, initialAsset]);

  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [deskLocation, setDeskLocation] = useState(targetAsset?.labRoom || targetAsset?.location || '');
  const [assignmentNotes, setAssignmentNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [assignedSuccess, setAssignedSuccess] = useState(false);

  // Sync desk location and current assigned faculty when target asset changes
  useEffect(() => {
    if (targetAsset) {
      setDeskLocation(targetAsset.labRoom || targetAsset.location || '');
      const match = faculty.find(
        f =>
          (targetAsset.assignedFacultyId && f.facultyId === targetAsset.assignedFacultyId) ||
          (targetAsset.assignedTo && f.fullName?.toLowerCase() === targetAsset.assignedTo.toLowerCase())
      );
      setSelectedFaculty(match || null);
    }
  }, [targetAsset?.id]);

  if (!isOpen || !targetAsset) return null;

  const isAvailableAsset = targetAsset.status === 'Available' || targetAsset.status === 'Unassigned';

  const handleAssign = (e) => {
    e.preventDefault();
    setSubmitting(true);

    // Allow selecting Unassigned to return asset to available pool
    if (!selectedFaculty) {
      updateAsset(
        targetAsset.id,
        {
          status: 'Available',
          assignedFacultyId: '',
          assignedTo: '',
          assignedUser: 'Unassigned',
          assignee: '',
          assignedEmail: '',
          employeeEmail: '',
          labRoom: deskLocation.trim() || targetAsset.labRoom || '',
          location: deskLocation.trim() || targetAsset.location || '',
          statusChangeNote: `Unassigned to Available pool by ${currentUser?.name || 'Admin'}`
        },
        currentUser?.name || 'Administrator'
      );
      api.post(`/assets/${targetAsset.id}/unassign`).catch(() => {});
      api.post('/sync/mutation', {
        type: 'ASSET_UNASSIGN',
        payload: { id: targetAsset.id },
        actor: currentUser?.name || 'Admin',
        role: currentUser?.role || 'Admin'
      }).catch(() => {});
      setAssignedSuccess(true);
      setTimeout(() => {
        setSubmitting(false);
        setAssignedSuccess(false);
        onClose();
      }, 500);
      return;
    }

    const empName = selectedFaculty.fullName;
    const empFacultyId = selectedFaculty.facultyId || selectedFaculty.id || '';
    const empEmail = selectedFaculty.email || '';
    const empDept = selectedFaculty.department || targetAsset.subBranch || targetAsset.category || 'General';
    const matchedRoom = rooms.find(
      r => r.name.toLowerCase() === (deskLocation || '').trim().toLowerCase()
    );

    const updatedData = {
      status: 'Assigned',
      assignedFacultyId: empFacultyId,
      assignedTo: empName,
      assignedUser: empName,
      assignee: empName,
      assignedEmail: empEmail,
      employeeEmail: empEmail,
      labRoom: deskLocation.trim() || targetAsset.labRoom || '',
      roomId: matchedRoom?.roomId || targetAsset.roomId || '',
      location: deskLocation.trim() || targetAsset.location || '',
      subBranch: targetAsset.subBranch || empDept,
      statusChangeNote: `Assigned to ${empName} (${empFacultyId}) by ${currentUser?.name || 'Admin'} (${currentUser?.role || 'Staff'}). Notes: ${assignmentNotes || 'N/A'}`
    };

    // 1. Immediately update in local state via AppContext
    updateAsset(targetAsset.id, updatedData, currentUser?.name || 'Administrator');

    // Sync employee login account if email present
    if (empName && empEmail) {
      const existing = (registeredEmployees || []).find(
        e => e.email?.toLowerCase() === empEmail.toLowerCase()
      );
      if (!existing && typeof registerEmployee === 'function') {
        registerEmployee({
          name: empName,
          email: empEmail,
          department: empDept,
          password: 'Employee@123'
        });
      }
    }

    // 2. Notification
    addNotification({
      title: `Asset Assigned: ${targetAsset.name}`,
      description: `Equipment allocated to ${empName}${empDept ? ` (${empDept})` : ''} by ${currentUser?.name || 'Management'}.`,
      type: 'asset_assigned',
      category: 'Asset',
      link: '/assets'
    });

    // 3. Backend sync in background
    api.post(`/assets/${targetAsset.id}/assign`, {
      assignedFacultyId: empFacultyId,
      assignee: empName,
      employeeName: empName,
      employeeEmail: empEmail,
      labRoom: deskLocation.trim() || targetAsset.labRoom || '',
      roomId: matchedRoom?.roomId || targetAsset.roomId || '',
      location: deskLocation.trim() || targetAsset.location || '',
      notes: assignmentNotes
    }).catch(() => {});

    api.post('/sync/mutation', {
      type: 'ASSET_ASSIGN',
      payload: {
        id: targetAsset.id,
        assignedFacultyId: empFacultyId,
        assignee: empName,
        employeeName: empName,
        employeeEmail: empEmail,
        department: empDept,
        labRoom: deskLocation.trim() || targetAsset.labRoom || '',
        roomId: matchedRoom?.roomId || targetAsset.roomId || '',
        location: deskLocation.trim() || targetAsset.location || '',
        notes: assignmentNotes
      },
      actor: currentUser?.name || 'Admin',
      role: currentUser?.role || 'Admin'
    }).catch(() => {});

    setAssignedSuccess(true);
    setTimeout(() => {
      setSubmitting(false);
      setAssignedSuccess(false);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-5 flex justify-center items-start">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-[#E5EAE5] flex flex-col max-h-[calc(100vh-2.5rem)] min-h-0 my-auto animate-in fade-in zoom-in-95 duration-200 font-sans">
        
        {/* Pinned Modal Header (Guaranteed NEVER Cut Off) */}
        <div className="px-6 py-4 border-b border-[#E5EAE5] flex items-center justify-between bg-[#F7F8F5] flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-[#315F50] text-white flex items-center justify-center shadow-md flex-shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#172D27] leading-tight">
                Assign Asset to Department Employee
              </h3>
              <p className="text-xs text-[#718078] mt-0.5">
                Authorized for <span className="font-bold text-[#315F50]">Admin</span> &amp; <span className="font-bold text-[#315F50]">IT Manager</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#718078] hover:text-[#172D27] hover:bg-slate-200/60 transition-colors cursor-pointer flex-shrink-0"
            title="Close Form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleAssign} className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
          
          {/* Target Equipment Selector (Allows choosing any available asset) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#172D27] flex items-center space-x-1.5">
                <Laptop className="w-3.5 h-3.5 text-[#315F50]" />
                <span>Select Equipment to Assign *</span>
              </label>
              <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                isAvailableAsset 
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                  : 'bg-amber-100 text-amber-800 border border-amber-300'
              }`}>
                {isAvailableAsset ? '🟢 Available in Pool' : `🟡 Reassigning (was ${targetAsset.assignedTo || targetAsset.assignedUser})`}
              </span>
            </div>

            <select
              value={selectedAssetId}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBDCD0] text-xs font-semibold text-[#172D27] bg-white focus:outline-none focus:border-[#315F50]"
            >
              <optgroup label="Available Equipment (Ready to Assign)">
                {assets.filter(a => a.status === 'Available' || a.status === 'Unassigned').map(a => (
                  <option key={a.id} value={a.id}>
                    [Available] {a.id} — {a.name} ({a.subBranch || a.category})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Currently Assigned Equipment (Reassign)">
                {assets.filter(a => a.status === 'Assigned').map(a => (
                  <option key={a.id} value={a.id}>
                    [Assigned to {a.assignedTo || a.assignedUser}] {a.id} — {a.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Other Assets">
                {assets.filter(a => a.status !== 'Available' && a.status !== 'Unassigned' && a.status !== 'Assigned').map(a => (
                  <option key={a.id} value={a.id}>
                    [{a.status}] {a.id} — {a.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Target Asset Summary Pill */}
          <div className="p-3.5 rounded-2xl bg-[#E6EFE8] border border-[#A9C7B5]/60 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#315F50] block">
                Selected Asset Model
              </span>
              <span className="text-sm font-black text-[#172D27] block">
                {targetAsset.name}
              </span>
              <span className="text-xs text-[#718078] font-mono">
                Tag: {targetAsset.id} &bull; {targetAsset.subBranch || targetAsset.category || 'General'} &bull; SN: {targetAsset.serialNumber || 'N/A'}
              </span>
            </div>
            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-white text-[#315F50] border border-[#A9C7B5]">
              ₹{Number(targetAsset.cost || 0).toLocaleString('en-IN')}
            </span>
          </div>

          {/* Searchable Faculty Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#172D27] block">
              Select Faculty Member *
            </label>
            <FacultySearchSelect
              valueId={selectedFaculty?.facultyId || ''}
              valueName={selectedFaculty?.fullName || ''}
              onChange={(fac) => setSelectedFaculty(fac)}
              includeUnassigned
              unassignedLabel="Unassigned (Return to Available Pool)"
              placeholder="Search faculty by name or department..."
            />
          </div>

          {/* Room / Desk Location */}
          <div>
            <label className="block text-xs font-bold text-[#172D27] mb-1">
              Room / Lab Location
            </label>
            <input
              type="text"
              list="assign-asset-rooms-list"
              value={deskLocation}
              onChange={(e) => setDeskLocation(e.target.value)}
              placeholder="Select existing room or type room name"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbdcd0] text-xs text-[#172D27] focus:outline-none focus:border-[#315F50]"
            />
            <datalist id="assign-asset-rooms-list">
              {rooms.map(r => (
                <option key={r.id || r.name} value={r.name} />
              ))}
            </datalist>
          </div>

          {/* Allocation Notes */}
          <div>
            <label className="block text-xs font-bold text-[#172D27] mb-1">
              Allocation Notes / Handover Remarks
            </label>
            <textarea
              rows="2"
              value={assignmentNotes}
              onChange={(e) => setAssignmentNotes(e.target.value)}
              placeholder="e.g. Assigned for lab coursework, research projects, or official institutional duties."
              className="w-full px-3.5 py-2 rounded-xl border border-[#cbdcd0] text-xs text-[#172D27] focus:outline-none focus:border-[#315F50]"
            />
          </div>

          {/* Authorization Notice */}
          <div className="flex items-center space-x-2 text-[11px] text-[#718078] bg-[#F7F8F5] p-2.5 rounded-xl border border-[#E5EAE5]">
            <Shield className="w-4 h-4 text-[#315F50] flex-shrink-0" />
            <span>
              Authorized Assignor: <strong>{currentUser?.name || 'Administrator'}</strong> ({currentUser?.role || 'Admin'})
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-[#E5EAE5] flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#718078] hover:bg-[#F7F8F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || assignedSuccess}
              className={`px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-md transition-all flex items-center space-x-2 cursor-pointer ${
                assignedSuccess
                  ? 'bg-emerald-600 text-white shadow-emerald-600/30 ring-2 ring-emerald-400'
                  : 'bg-[#315F50] hover:bg-[#244B3E] text-white shadow-[#315F50]/20'
              }`}
            >
              {assignedSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>Assigned Successfully!</span>
                </>
              ) : submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Assigning...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm Assignment</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
