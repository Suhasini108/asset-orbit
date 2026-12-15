/**
 * Shared matching helper to determine whether an asset belongs to a given user/faculty
 * using facultyId, email, full name, or known aliases (e.g. "JDP sir" <-> "Dr. Jagadeesh D Pujari").
 */
export function isAssetAssignedToUser(asset, user) {
  if (!asset || !user) return false;
  if (asset.status === 'Available' || asset.status === 'Retired' || asset.status === 'Disposed') {
    return false;
  }

  const uFacultyId = (user.facultyId || '').toLowerCase().trim();
  const aFacultyId = (asset.assignedFacultyId || '').toLowerCase().trim();
  if (uFacultyId && aFacultyId && uFacultyId === aFacultyId) {
    return true;
  }

  const uEmail = (user.email || '').toLowerCase().trim();
  const aEmail = (asset.assignedEmail || asset.employeeEmail || '').toLowerCase().trim();
  if (uEmail && aEmail && uEmail === aEmail) {
    return true;
  }

  const aTo = (asset.assignedTo || asset.assignee || '').toLowerCase().trim();
  const aUser = (asset.assignedUser || '').toLowerCase().trim();
  const candidateNames = [
    user.fullName,
    user.name,
    ...(Array.isArray(user.aliases) ? user.aliases : [])
  ]
    .filter(Boolean)
    .map(n => n.toLowerCase().trim());

  for (const name of candidateNames) {
    const firstNameEmp = name.split(' ')[0] || '';
    const firstNameAssignee = (aTo || aUser).split(' ')[0] || '';
    if (
      aTo === name ||
      aUser === name ||
      (aTo && aTo !== 'unassigned' && (aTo.includes(name) || name.includes(aTo))) ||
      (aUser && aUser !== 'unassigned' && (aUser.includes(name) || name.includes(aUser))) ||
      (firstNameEmp.length > 2 && firstNameEmp === firstNameAssignee)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Shared helper to compute assigned assets for a Faculty record by facultyId, email, name, or aliases.
 */
export function getAssetsForFaculty(assets = [], facultyRecord) {
  if (!facultyRecord) return [];
  const fid = (facultyRecord.facultyId || facultyRecord.id || '').toLowerCase().trim();
  const fEmail = (facultyRecord.email || '').toLowerCase().trim();
  const names = [
    facultyRecord.fullName,
    facultyRecord.name,
    ...(Array.isArray(facultyRecord.aliases) ? facultyRecord.aliases : [])
  ]
    .filter(Boolean)
    .map(n => n.trim().replace(/\s+/g, ' ').toLowerCase());

  return (assets || []).filter(asset => {
    if (asset.status === 'Available' || asset.status === 'Retired' || asset.status === 'Disposed') {
      return false;
    }
    const aFacId = (asset.assignedFacultyId || '').toLowerCase().trim();
    if (fid && aFacId === fid) return true;

    const aEmail = (asset.assignedEmail || asset.employeeEmail || '').toLowerCase().trim();
    if (fEmail && aEmail === fEmail) return true;

    const aTo = (asset.assignedTo || asset.assignee || asset.assignedUser || '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
    return Boolean(aTo && names.includes(aTo));
  });
}
