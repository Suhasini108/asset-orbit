import React, { useState, useEffect } from 'react';
import { X, Box, Plus, Layers } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import FacultySearchSelect from '../common/FacultySearchSelect';

export default function AddAssetModal({ isOpen, onClose, initialLab = null }) {
  const { categories, rooms = [], addAsset } = useApp();
  const { registeredEmployees = [], registerEmployee, currentUser } = useAuth();

  const [formData, setFormData] = useState({
    name: initialLab ? `Dell OptiPlex 7090 Tower (${initialLab.dept} Lab)` : 'Dell OptiPlex 7090 Tower',
    category: 'Engineering',
    subBranch: initialLab ? initialLab.dept : 'CSE',
    labRoom: initialLab ? initialLab.name : '',
    roomId: '',
    benchNumber: 'Bench 01',
    serialNumber: `OPT-${initialLab ? initialLab.dept : 'CSE'}-${Math.floor(1000 + Math.random() * 9000)}`,
    quantity: 1,
    vendor: 'Institutional Supply',
    purchaseDate: new Date().toISOString().slice(0, 10),
    cost: 55000,
    salvageValue: 5000,
    usefulLifeYears: 5,
    warrantyExpiry: new Date(Date.now() + 3 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    location: initialLab ? `${initialLab.room || initialLab.name}, Academic Block` : '',
    status: 'Available',
    assignedFacultyId: '',
    assignedTo: '',
    assignedUser: 'Unassigned',
    assignedEmail: ''
  });

  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen && initialLab) {
      setFormData(prev => ({
        ...prev,
        subBranch: initialLab.dept || prev.subBranch,
        labRoom: initialLab.name || prev.labRoom
      }));
    }
  }, [isOpen, initialLab]);

  const selectedCategoryObj = categories.find(c => c.name === formData.category) || categories[0];
  const subBranches = (selectedCategoryObj?.subBranches || ['General']).filter(
    sb => sb !== 'Data Science' && sb !== 'Cyber Security'
  );

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'category') {
      const selCat = categories.find(c => c.name === value) || categories[0];
      const validSubs = (selCat?.subBranches || ['General']).filter(
        sb => sb !== 'Data Science' && sb !== 'Cyber Security'
      );
      setFormData(prev => ({
        ...prev,
        category: value,
        subBranch: validSubs[0] || 'General'
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: null }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Asset model name is required';
    if (!formData.cost || formData.cost <= 0) newErrors.cost = 'Valid purchase cost is required';
    if (!formData.serialNumber.trim()) newErrors.serialNumber = 'Base serial number is required';
    if (formData.quantity < 1) newErrors.quantity = 'Quantity must be at least 1';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    let finalStatus = formData.status;
    let finalFacultyId = '';
    let finalAssignedTo = '';
    let finalAssignedEmail = '';

    if (selectedFaculty) {
      finalStatus = finalStatus === 'Available' ? 'Assigned' : finalStatus;
      finalFacultyId = selectedFaculty.facultyId || selectedFaculty.id || '';
      finalAssignedTo = selectedFaculty.fullName;
      finalAssignedEmail = selectedFaculty.email || '';
    } else if (finalStatus === 'Available') {
      finalFacultyId = '';
      finalAssignedTo = '';
      finalAssignedEmail = '';
    }

    const matchedRoom = rooms.find(
      r => r.name.toLowerCase() === (formData.labRoom || '').trim().toLowerCase()
    );

    const assetPayload = {
      name: formData.name.trim(),
      category: formData.category,
      subBranch: formData.subBranch,
      labRoom: formData.labRoom.trim(),
      roomId: matchedRoom?.roomId || formData.roomId || '',
      benchNumber: formData.benchNumber,
      serialNumber: formData.serialNumber.trim(),
      vendor: formData.vendor || 'Institutional Supply',
      purchaseDate: formData.purchaseDate,
      cost: parseFloat(formData.cost),
      salvageValue: parseFloat(formData.salvageValue) || 0,
      usefulLifeYears: parseInt(formData.usefulLifeYears, 10) || 5,
      warrantyExpiry: formData.warrantyExpiry,
      location: formData.location.trim() || formData.labRoom.trim(),
      status: finalStatus,
      assignedFacultyId: finalFacultyId,
      assignedTo: finalAssignedTo,
      assignedUser: finalAssignedTo || (finalStatus === 'Available' ? 'Unassigned' : 'Department Pool'),
      assignee: finalAssignedTo,
      assignedEmail: finalAssignedEmail,
      employeeEmail: finalAssignedEmail
    };

    addAsset(assetPayload, parseInt(formData.quantity, 10), currentUser?.name || 'Workspace Admin');

    // Ensure employee login account sync if faculty has email
    if (selectedFaculty && finalAssignedEmail) {
      const existing = (registeredEmployees || []).find(
        e => e.email?.toLowerCase() === finalAssignedEmail.toLowerCase()
      );
      if (!existing && typeof registerEmployee === 'function') {
        registerEmployee({
          name: finalAssignedTo,
          email: finalAssignedEmail,
          department: selectedFaculty.department || formData.subBranch || 'ISE',
          password: 'Employee@123'
        });
      }
    }

    setSelectedFaculty(null);
    onClose();
  };

  const qty = parseInt(formData.quantity, 10) || 1;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-[#0f1424] rounded-3xl shadow-2xl border border-[#E5EAE5] dark:border-slate-800 flex flex-col max-h-[88vh] overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200 font-sans">
        
        {/* Pinned Modal Header (Guaranteed NEVER Cut Off) */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/60 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-[#234937] text-white flex items-center justify-center shadow-md flex-shrink-0">
              <Box className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                Provision New Asset &amp; Assign
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Register equipment for any department and optionally allocate directly to an employee.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex-shrink-0"
            title="Close Form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          
          {/* Quantity Batch Banner */}
          <div className="p-4 rounded-2xl bg-[#E6EFE8]/60 dark:bg-indigo-950/30 border border-[#A9C7B5]/60 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Layers className="w-5 h-5 text-[#234937]" />
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Quantity Batch Field
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Enter quantity &gt; 1 to auto-generate individual sequential QR tags.
                </span>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Qty:
              </label>
              <input
                type="number"
                name="quantity"
                min="1"
                max="100"
                value={formData.quantity}
                onChange={handleChange}
                className="w-20 px-3 py-1.5 rounded-xl text-center text-sm font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[#234937] focus:ring-2 focus:ring-[#315F50]"
              />
            </div>
          </div>

          {/* Section 1: Department & Sub-Branch Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Category *
              </label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium"
              >
                {categories.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Sub-Branch / Department *
              </label>
              <select
                name="subBranch"
                value={formData.subBranch}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium"
              >
                {subBranches.map(sb => (
                  <option key={sb} value={sb}>{sb}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Section 2: Model & Serial Number */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Asset Model Name *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. HP ProDesk 600 G6"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              {errors.name && <p className="text-[10px] text-rose-500 mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Base Serial Number *
              </label>
              <input
                type="text"
                name="serialNumber"
                value={formData.serialNumber}
                onChange={handleChange}
                placeholder="e.g. SN-HP-2026-001"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              {errors.serialNumber && <p className="text-[10px] text-rose-500 mt-1">{errors.serialNumber}</p>}
            </div>
          </div>

          {/* Section 3: Cost & Vendor */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Cost (₹) *
              </label>
              <input
                type="number"
                name="cost"
                value={formData.cost}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Vendor
              </label>
              <input
                type="text"
                name="vendor"
                value={formData.vendor}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Initial Status
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={(e) => {
                  handleChange(e);
                  if (e.target.value === 'Available') setSelectedFaculty(null);
                }}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium"
              >
                <option value="Available">Available (In Pool)</option>
                <option value="Assigned">Assigned (Active)</option>
                <option value="In Repair">In Repair</option>
              </select>
            </div>
          </div>

          {/* Section 4: Searchable Faculty Assignment */}
          <div className="p-4 rounded-2xl bg-[#F7F9F6] dark:bg-slate-900 border border-[#CBDCD0] space-y-2">
            <label className="block text-xs font-bold text-slate-900 dark:text-white">
              Assign to Faculty Member (Optional)
            </label>
            <FacultySearchSelect
              valueId={selectedFaculty?.facultyId || ''}
              valueName={selectedFaculty?.fullName || ''}
              onChange={(fac) => {
                setSelectedFaculty(fac);
                setFormData(prev => ({
                  ...prev,
                  status: fac ? 'Assigned' : 'Available',
                  assignedFacultyId: fac ? fac.facultyId : '',
                  assignedTo: fac ? fac.fullName : ''
                }));
              }}
              includeUnassigned
              unassignedLabel="Unassigned (Keep in Available Pool)"
            />
          </div>

          {/* Section 5: Room / Location Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Room / Lab Location *
              </label>
              <input
                type="text"
                name="labRoom"
                list="assetorbit-rooms-list"
                value={formData.labRoom}
                onChange={handleChange}
                placeholder="Select existing room or enter room name (e.g. Room 204)"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              <datalist id="assetorbit-rooms-list">
                {rooms.map(r => (
                  <option key={r.id || r.name} value={r.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Desk / Bench Number
              </label>
              <input
                type="text"
                name="benchNumber"
                value={formData.benchNumber}
                onChange={handleChange}
                placeholder="e.g. Bench 01"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Pinned Modal Actions Footer */}
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100 dark:border-slate-800 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 text-xs font-bold rounded-xl bg-[#234937] hover:bg-[#1a382a] text-white shadow-md shadow-[#234937]/25 transition-all flex items-center space-x-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{qty > 1 ? `Provision ${qty} Assets in Batch` : 'Save Asset Record'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
