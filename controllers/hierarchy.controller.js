const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const User = require('../models/user.model');
const School = require('../models/school.model');
const TeacherProfile = require('../models/teacherProfile.model');
const TeacherParent = require('../models/teacherParent.model');
const TeacherStudent = require('../models/teacherStudent.model');
const ApprovalRequest = require('../models/approvalRequest.model');
const AuditLog = require('../models/auditLog.model');
const Child = require('../models/child.model');

const audit = async (req, action, targetType, targetId, metadata = {}) => {
  await AuditLog.create({ actor: req.user?._id || null, action, targetType, targetId: targetId || null, metadata, ipAddress: req.ip || '' });
};
const safeUser = (u) => ({ _id: u._id, name: u.name, email: u.email, mobile: u.mobile, role: u.role, approvalStatus: u.approvalStatus, isActive: u.isActive });

const normalizeCombination = (x = {}) => ({
  className: String(x.className || '').trim(),
  syllabus: String(x.syllabus || '').trim(),
  subject: String(x.subject || '').trim(),
  book: String(x.book || '').trim(),
  active: x.active !== false,
});
const combinationIdentity = (x) => [x.className, x.syllabus, x.subject].map(v => String(v).trim().toLocaleLowerCase()).join('|');
const findSchoolCombinationConflict = async ({ schoolId, combinations, excludeTeacherId = null }) => {
  const identities = new Set(combinations.map(combinationIdentity));
  if (!identities.size) return null;
  const filter = { school: schoolId || null };
  if (excludeTeacherId) filter.user = { $ne: excludeTeacherId };
  const profiles = await TeacherProfile.find(filter).select('user teachingCombinations').lean();
  for (const profile of profiles) {
    for (const saved of (profile.teachingCombinations || [])) {
      if (saved.active === false) continue;
      if (identities.has(combinationIdentity(saved))) {
        const owner = await User.findById(profile.user).select('name').lean();
        return { combination: saved, teacherName: owner?.name || 'another teacher' };
      }
    }
  }
  return null;
};

// Public teacher registration. Public payload cannot select another role.
exports.registerTeacher = asyncHandler(async (req, res) => {
  const { name, email, password, mobile = '', schoolId, bio = '', grades = [], teachingCombinations = [] } = req.body;
  if (!name || !email || !password) return res.status(400).json({ success: false, message: 'name, email and password are required.' });
  if (String(password).length < 8) return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
  const normalizedEmail = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
  if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ success: false, message: 'Email already registered.' });
  let school = null;
  if (schoolId) {
    school = await School.findOne({ _id: schoolId, isActive: true });
    if (!school) return res.status(404).json({ success: false, message: 'Active school not found.' });
  }
  if (!Array.isArray(teachingCombinations) || !teachingCombinations.length) return res.status(400).json({ success: false, message: 'At least one teaching combination is required.' });
  const combinations = teachingCombinations.map(normalizeCombination);
  if (combinations.some(x => !x.className || !x.syllabus || !x.subject || !x.book)) return res.status(400).json({ success: false, message: 'Each teaching combination requires Class, Syllabus, Subject and Book.' });
  const ownKeys = combinations.map(x => [combinationIdentity(x), x.book.toLocaleLowerCase()].join('|'));
  if (new Set(ownKeys).size !== ownKeys.length) return res.status(409).json({ success: false, message: 'Duplicate Class, Syllabus, Subject and Book entries are not allowed in the same teacher profile.' });
  const conflict = await findSchoolCombinationConflict({ schoolId: school?._id || null, combinations });
  if (conflict) return res.status(409).json({ success: false, message: `This Class + Syllabus + Subject combination is already registered by ${conflict.teacherName} in this school. Book does not create a separate combination.` });
  const teacher = await User.create({ name: String(name).trim(), email: normalizedEmail, password, mobile, role: 'teacher', isActive: false, isVerified: false, approvalStatus: 'pending', schoolProfile: school?._id || null });
  const derivedGrades = [...new Set([...(Array.isArray(grades) ? grades.map(String) : []), ...combinations.map(x => x.className)])];
  await TeacherProfile.create({ user: teacher._id, school: school?._id || null, bio, grades: derivedGrades, teachingCombinations: combinations });
  await ApprovalRequest.create({ requestType: 'teacher_signup', requester: teacher._id, school: school?._id || null, status: 'pending' });
  res.status(201).json({ success: true, message: 'Teacher registration submitted. Admin approval is required before login.', data: { id: teacher._id, email: teacher.email, approvalStatus: teacher.approvalStatus } });
});

// Public parent self-registration. Parent account can log in immediately;
// teacher/student relationships still require the existing approval workflow.
exports.registerParent = asyncHandler(async (req, res) => {
  const { name, email, password, mobile = '' } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: 'name, email and password are required.' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
  }
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ success: false, message: 'Email already registered. Please sign in.' });
  }
  const parent = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password,
    mobile: String(mobile || '').trim(),
    role: 'parent',
    isActive: true,
    isVerified: true,
    approvalStatus: 'not_required',
  });
  return res.status(201).json({
    success: true,
    message: 'Parent account created successfully. You can now sign in.',
    data: { id: parent._id, name: parent.name, email: parent.email, role: parent.role },
  });
});

exports.listAdminApprovals = asyncHandler(async (req, res) => {
  const requests = await ApprovalRequest.find({ status: 'pending', requestType: { $in: ['teacher_signup', 'school_signup'] } })
    .populate('requester', 'name email mobile role approvalStatus')
    .populate('school', 'name code').sort({ createdAt: 1 }).lean();
  res.json({ success: true, data: requests });
});

exports.decideAdminApproval = asyncHandler(async (req, res) => {
  const { decision, note = '' } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ success: false, message: 'decision must be approved or rejected.' });
  const request = await ApprovalRequest.findOne({ _id: req.params.requestId, status: 'pending', requestType: { $in: ['teacher_signup', 'school_signup'] } });
  if (!request) return res.status(404).json({ success: false, message: 'Pending admin approval request not found.' });
  const account = await User.findById(request.requester);
  if (!account) return res.status(404).json({ success: false, message: 'Applicant account not found.' });
  request.status = decision; request.reviewer = req.user._id; request.decidedAt = new Date(); request.decisionNote = String(note).slice(0, 1000);
  account.approvalStatus = decision; account.approvedBy = req.user._id; account.approvedAt = new Date(); account.isActive = decision === 'approved'; account.isVerified = decision === 'approved';
  await Promise.all([request.save(), account.save()]);
  if (decision === 'approved' && request.requestType === 'teacher_signup') {
    try { await require('../utils/autoTeacherMatcher').autoMatchAllChildrenForTeacher(account._id); }
    catch (matchError) { console.error('[autoTeacherMatcher] Teacher-approval matching failed:', matchError); }
  }
  await audit(req, `admin_${decision}_${request.requestType}`, 'User', account._id, { requestId: String(request._id) });
  res.json({ success: true, message: `Teacher ${decision}.`, data: { requestId: request._id, user: safeUser(account) } });
});

// Admin teacher directory: only teacher accounts are exposed; credentials are never returned.
exports.listAdminTeachers = asyncHandler(async (req, res) => {
  const search = String(req.query.search || '').trim();
  const status = String(req.query.status || 'all');
  const filter = { role: 'teacher' };
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;
  if (status === 'pending') filter.approvalStatus = 'pending';
  if (search) {
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: safe, $options: 'i' } }, { email: { $regex: safe, $options: 'i' } }, { mobile: { $regex: safe, $options: 'i' } }];
  }
  const teachers = await User.find(filter).select('name email mobile role isActive approvalStatus createdAt').sort({ createdAt: -1 }).lean();
  const ids = teachers.map(t => t._id);
  const profiles = await TeacherProfile.find({ user: { $in: ids } }).populate('school', 'name code').lean();
  const byUser = new Map(profiles.map(p => [String(p.user), p]));
  return res.json({ success: true, data: teachers.map(t => ({ ...t, profile: byUser.get(String(t._id)) || null })) });
});

exports.getAdminTeacher = asyncHandler(async (req, res) => {
  const teacher = await User.findOne({ _id: req.params.teacherId, role: 'teacher' }).select('name email mobile role isActive approvalStatus createdAt').lean();
  if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found.' });
  const profile = await TeacherProfile.findOne({ user: teacher._id }).populate('school', 'name code').lean();
  return res.json({ success: true, data: { ...teacher, profile: profile || null } });
});

exports.updateAdminTeacher = asyncHandler(async (req, res) => {
  const teacher = await User.findOne({ _id: req.params.teacherId, role: 'teacher' });
  if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found.' });
  const { name, mobile, bio, teachingCombinations, isActive } = req.body || {};
  if (name !== undefined) { if (!String(name).trim()) return res.status(400).json({ success: false, message: 'Teacher name cannot be empty.' }); teacher.name = String(name).trim(); }
  if (mobile !== undefined) teacher.mobile = String(mobile).trim();
  if (isActive !== undefined) { if (typeof isActive !== 'boolean') return res.status(400).json({ success: false, message: 'isActive must be boolean.' }); teacher.isActive = isActive; }
  let profile = await TeacherProfile.findOne({ user: teacher._id });
  if (!profile) profile = new TeacherProfile({ user: teacher._id });
  if (bio !== undefined) profile.bio = String(bio).slice(0, 3000);
  if (teachingCombinations !== undefined) {
    if (!Array.isArray(teachingCombinations)) return res.status(400).json({ success: false, message: 'teachingCombinations must be an array.' });
    const combinations = teachingCombinations.map(x => ({ className: String(x.className || '').trim(), syllabus: String(x.syllabus || '').trim(), subject: String(x.subject || '').trim(), book: String(x.book || '').trim(), active: x.active !== false }));
    if (combinations.some(x => !x.className || !x.syllabus || !x.subject || !x.book)) return res.status(400).json({ success: false, message: 'Each combination requires class, syllabus, subject and book.' });
    const keys = combinations.map(x => [combinationIdentity(x), x.book.toLocaleLowerCase()].join('|'));
    if (new Set(keys).size !== keys.length) return res.status(400).json({ success: false, message: 'Duplicate Class, Syllabus, Subject and Book entries are not allowed.' });
    const conflict = await findSchoolCombinationConflict({ schoolId: profile.school || teacher.schoolProfile || null, combinations, excludeTeacherId: teacher._id });
    if (conflict) return res.status(409).json({ success: false, message: `This Class + Syllabus + Subject combination is already registered by ${conflict.teacherName} in this school.` });
    profile.teachingCombinations = combinations;
    profile.grades = [...new Set(combinations.map(x => x.className))];
  }
  await Promise.all([teacher.save(), profile.save()]);
  // Re-evaluate child links whenever an administrator changes a teacher's
  // active status or teaching combinations. Matching itself only uses Class + Subject.
  if (teacher.isActive && teacher.approvalStatus !== 'rejected' && teacher.approvalStatus !== 'suspended') {
    try { await require('../utils/autoTeacherMatcher').autoMatchAllChildrenForTeacher(teacher._id); }
    catch (matchError) { console.error('[autoTeacherMatcher] Admin teacher-update matching failed:', matchError); }
  }
  await audit(req, 'admin_updated_teacher_profile', 'User', teacher._id, { changedFields: Object.keys(req.body || {}) });
  const savedProfile = await TeacherProfile.findOne({ user: teacher._id }).populate('school', 'name code').lean();
  return res.json({ success: true, message: 'Teacher profile updated successfully.', data: { ...safeUser(teacher), createdAt: teacher.createdAt, profile: savedProfile } });
});



// Admin parent directory. Child and relationship records are read-only here;
// profile edits never reassign ownership or rewrite academic history.
exports.listAdminParents = asyncHandler(async (req, res) => {
  const search = String(req.query.search || '').trim();
  const status = String(req.query.status || 'all');
  const filter = { role: 'parent' };
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;
  if (status === 'pending') filter.approvalStatus = 'pending';
  if (search) {
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: safe, $options: 'i' } }, { email: { $regex: safe, $options: 'i' } }, { mobile: { $regex: safe, $options: 'i' } }];
  }
  const parents = await User.find(filter).select('name email mobile role isActive approvalStatus createdAt').sort({ createdAt: -1 }).lean();
  const ids = parents.map(p => p._id);
  const [children, teacherLinks] = await Promise.all([
    Child.find({ owner: { $in: ids }, isDeleted: { $ne: true } }).select('name age grade owner createdAt').lean(),
    TeacherParent.find({ parent: { $in: ids } }).populate('teacher', 'name email').select('parent teacher status createdAt').lean()
  ]);
  const childCounts = new Map(); children.forEach(c => childCounts.set(String(c.owner), (childCounts.get(String(c.owner)) || 0) + 1));
  const linkCounts = new Map(); teacherLinks.forEach(r => linkCounts.set(String(r.parent), (linkCounts.get(String(r.parent)) || 0) + 1));
  return res.json({ success: true, data: parents.map(p => ({ ...p, childCount: childCounts.get(String(p._id)) || 0, teacherConnectionCount: linkCounts.get(String(p._id)) || 0 })) });
});

exports.getAdminParent = asyncHandler(async (req, res) => {
  const parent = await User.findOne({ _id: req.params.parentId, role: 'parent' }).select('name email mobile role isActive approvalStatus createdAt').lean();
  if (!parent) return res.status(404).json({ success: false, message: 'Parent not found.' });
  const children = await Child.find({ owner: parent._id, isDeleted: { $ne: true } }).select('name age grade createdAt').sort({ createdAt: -1 }).lean();
  const childIds = children.map(c => c._id);
  const [teacherConnections, childTeacherConnections] = await Promise.all([
    TeacherParent.find({ parent: parent._id }).populate('teacher', 'name email mobile').sort({ createdAt: -1 }).lean(),
    TeacherStudent.find({ parent: parent._id, child: { $in: childIds } }).populate('teacher', 'name email mobile').populate('child', 'name grade').populate('subject', 'name subjectName').sort({ createdAt: -1 }).lean()
  ]);
  return res.json({ success: true, data: { ...parent, children, teacherConnections, childTeacherConnections } });
});

exports.updateAdminParent = asyncHandler(async (req, res) => {
  const parent = await User.findOne({ _id: req.params.parentId, role: 'parent' });
  if (!parent) return res.status(404).json({ success: false, message: 'Parent not found.' });
  const { name, mobile, isActive } = req.body || {};
  if (name !== undefined) { if (!String(name).trim()) return res.status(400).json({ success: false, message: 'Parent name cannot be empty.' }); parent.name = String(name).trim(); }
  if (mobile !== undefined) parent.mobile = String(mobile).trim();
  if (isActive !== undefined) {
    if (typeof isActive !== 'boolean') return res.status(400).json({ success: false, message: 'isActive must be boolean.' });
    parent.isActive = isActive;
    parent.approvalStatus = isActive ? (parent.approvalStatus === 'pending' ? 'pending' : 'approved') : 'suspended';
  }
  await parent.save();
  await audit(req, 'admin_updated_parent_profile', 'User', parent._id, { changedFields: Object.keys(req.body || {}) });
  return res.json({ success: true, message: 'Parent profile updated successfully.', data: safeUser(parent) });
});


// Teacher invites/creates a parent. Parent account remains blocked until teacher approves.
exports.inviteParent = asyncHandler(async (req, res) => {
  if (req.user.role !== 'teacher') return res.status(403).json({ success: false, message: 'Only teachers can invite parents.' });
  const { name, email, password, mobile = '', schoolId } = req.body;
  if (!name || !email || !password || String(password).length < 8) return res.status(400).json({ success: false, message: 'name, email and a password of at least 8 characters are required.' });
  const normalizedEmail = String(email).trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ success: false, message: 'Email already registered. Ask the parent to use the existing account connection flow.' });
  const teacherProfile = await TeacherProfile.findOne({ user: req.user._id });
  const school = schoolId ? await School.findOne({ _id: schoolId, isActive: true }) : null;
  if (schoolId && (!school || !teacherProfile || String(teacherProfile.school || '') !== String(school._id))) return res.status(403).json({ success: false, message: 'Teacher is not associated with this school.' });
  const parent = await User.create({ name: String(name).trim(), email: normalizedEmail, password, mobile, role: 'parent', isActive: false, approvalStatus: 'pending', invitedBy: req.user._id, schoolProfile: school?._id || teacherProfile?.school || null });
  const relation = await TeacherParent.create({ teacher: req.user._id, parent: parent._id, school: parent.schoolProfile || null, status: 'pending', requestedBy: req.user._id });
  const approval = await ApprovalRequest.create({ requestType: 'parent_teacher_connection', requester: parent._id, targetUser: req.user._id, school: parent.schoolProfile || null, status: 'pending', note: 'Parent invited by teacher; awaiting teacher activation.' });
  await audit(req, 'teacher_invited_parent', 'User', parent._id, { relationshipId: String(relation._id), requestId: String(approval._id) });
  res.status(201).json({ success: true, message: 'Parent account created in pending state. Approve the connection to activate login.', data: { parent: safeUser(parent), relationshipId: relation._id, approvalRequestId: approval._id } });
});

exports.listTeacherApprovals = asyncHandler(async (req, res) => {
  if (req.user.role !== 'teacher') return res.status(403).json({ success: false, message: 'Teacher access required.' });
  const requests = await ApprovalRequest.find({ targetUser: req.user._id, status: 'pending', requestType: { $in: ['parent_teacher_connection', 'child_teacher_enrollment'] } })
    .populate('requester', 'name email mobile role')
    .populate('child', 'name age grade owner').sort({ createdAt: 1 }).lean();
  res.json({ success: true, data: requests });
});

exports.decideTeacherApproval = asyncHandler(async (req, res) => {
  if (req.user.role !== 'teacher') return res.status(403).json({ success: false, message: 'Teacher access required.' });
  const { decision, note = '' } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ success: false, message: 'decision must be approved or rejected.' });
  const request = await ApprovalRequest.findOne({ _id: req.params.requestId, targetUser: req.user._id, status: 'pending', requestType: { $in: ['parent_teacher_connection', 'child_teacher_enrollment'] } });
  if (!request) return res.status(404).json({ success: false, message: 'Pending request not found for this teacher.' });
  request.status = decision; request.reviewer = req.user._id; request.decidedAt = new Date(); request.decisionNote = String(note).slice(0, 1000);
  if (request.requestType === 'parent_teacher_connection') {
    const relation = await TeacherParent.findOne({ teacher: req.user._id, parent: request.requester });
    const parent = await User.findById(request.requester);
    if (!relation || !parent) return res.status(404).json({ success: false, message: 'Parent relationship not found.' });
    relation.status = decision; relation.reviewedBy = req.user._id; relation.reviewedAt = new Date();
    if (decision === 'approved') { parent.approvalStatus = 'approved'; parent.approvedBy = req.user._id; parent.approvedAt = new Date(); parent.isActive = true; parent.isVerified = true; }
    else { parent.approvalStatus = 'rejected'; parent.isActive = false; }
    await Promise.all([relation.save(), parent.save()]);
  } else {
    const enrollment = await TeacherStudent.findOne({ teacher: req.user._id, child: request.child });
    if (!enrollment) return res.status(404).json({ success: false, message: 'Student enrollment not found.' });
    // A primary teacher approval activates the child login. Other teacher associations do not change account activation.
    enrollment.status = decision; enrollment.approvedBy = req.user._id; enrollment.approvedAt = new Date();
    if (decision === 'approved' && enrollment.isPrimaryTeacher) {
      const childLogin = await User.findOne({ childProfile: enrollment.child });
      if (childLogin) { childLogin.approvalStatus = 'approved'; childLogin.approvedBy = req.user._id; childLogin.approvedAt = new Date(); childLogin.isActive = true; await childLogin.save(); }
    }
    await enrollment.save();
  }
  await request.save();
  await audit(req, `teacher_${decision}_${request.requestType}`, request.requestType === 'child_teacher_enrollment' ? 'Child' : 'User', request.child || request.requester, { requestId: String(request._id) });
  res.json({ success: true, message: `Request ${decision}.`, data: { requestId: request._id, status: decision } });
});

// Parent requests an existing approved teacher to teach a child. First approved teacher becomes primary.
exports.requestChildEnrollment = asyncHandler(async (req, res) => {
  if (req.user.role !== 'parent') return res.status(403).json({ success: false, message: 'Parent access required.' });
  const { childId, teacherId, subjectId = null } = req.body;
  const child = await Child.findOne({ _id: childId, owner: req.user._id, isDeleted: { $ne: true } });
  if (!child) return res.status(404).json({ success: false, message: 'Child profile not found or not owned by this parent.' });
  const teacher = await User.findOne({ _id: teacherId, role: 'teacher', isActive: true, approvalStatus: 'approved' });
  if (!teacher) return res.status(404).json({ success: false, message: 'Approved teacher not found.' });
  const parentRelation = await TeacherParent.findOne({ teacher: teacherId, parent: req.user._id, status: 'approved' });
  if (!parentRelation) return res.status(403).json({ success: false, message: 'Parent must be connected to this teacher first.' });
  const existing = await TeacherStudent.findOne({ teacher: teacherId, child: child._id, subject: subjectId });
  if (existing && ['pending', 'approved'].includes(existing.status)) return res.status(409).json({ success: false, message: 'This child is already linked or awaiting approval for this teacher and subject.' });
  const hasPrimary = await TeacherStudent.exists({ child: child._id, isPrimaryTeacher: true, status: 'approved' });
  const enrollment = await TeacherStudent.create({ teacher: teacherId, child: child._id, parent: req.user._id, school: teacher.schoolProfile || null, subject: subjectId, grade: child.grade, isPrimaryTeacher: !hasPrimary, status: 'pending' });
  const approval = await ApprovalRequest.create({ requestType: 'child_teacher_enrollment', requester: req.user._id, targetUser: teacherId, child: child._id, status: 'pending', note: subjectId ? `Subject association: ${subjectId}` : 'Student association request' });
  await audit(req, 'parent_requested_child_teacher_enrollment', 'Child', child._id, { teacherId: String(teacherId), enrollmentId: String(enrollment._id) });
  res.status(201).json({ success: true, message: 'Child association request submitted to teacher.', data: { enrollment, approvalRequestId: approval._id } });
});

exports.getMyTeacherParents = asyncHandler(async (req, res) => {
  if (req.user.role === 'teacher') {
    const data = await TeacherParent.find({ teacher: req.user._id, status: { $in: ['pending', 'approved'] } }).populate('parent', 'name email mobile approvalStatus').sort({ createdAt: -1 });
    return res.json({ success: true, data });
  }
  if (req.user.role === 'parent') {
    const data = await TeacherParent.find({ parent: req.user._id, status: { $in: ['pending', 'approved'] } }).populate('teacher', 'name email mobile').sort({ createdAt: -1 });
    return res.json({ success: true, data });
  }
  return res.status(403).json({ success: false, message: 'Teacher or parent access required.' });
});


// Returns the authenticated teacher's saved academic combinations.

// Parent view of teacher connections created for the parent's children.
// This is separate from TeacherParent invitations because automatic matching
// creates TeacherStudent records directly.
exports.getParentChildTeacherRelationships = asyncHandler(async (req, res) => {
  if (req.user.role !== 'parent') return res.status(403).json({ success: false, message: 'Parent access required.' });
  const children = await Child.find({ owner: req.user._id, isDeleted: { $ne: true } }).select('_id name grade').lean();
  const childIds = children.map(child => child._id);
  if (!childIds.length) return res.json({ success: true, data: [] });
  const rows = await TeacherStudent.find({ parent: req.user._id, child: { $in: childIds } })
    .populate('teacher', 'name email mobile isActive approvalStatus')
    .populate('child', 'name grade')
    .populate('subject', 'name subjectName')
    .sort({ createdAt: -1 }).lean();
  const data = rows.filter(row => row.teacher && row.child).map(row => ({
    _id: row._id, teacher: row.teacher, child: row.child, status: row.status,
    matchedSubjects: row.matchedSubjects || (row.subject ? [row.subject.name || row.subject.subjectName].filter(Boolean) : []),
    connectionSource: row.connectionSource || 'manual', isPrimaryTeacher: Boolean(row.isPrimaryTeacher),
    approvedAt: row.approvedAt, createdAt: row.createdAt
  }));
  return res.json({ success: true, data });
});

exports.getTeacherProfile = asyncHandler(async (req, res) => {
  if (req.user.role !== 'teacher') return res.status(403).json({ success: false, message: 'Teacher access required.' });
  const profile = await TeacherProfile.findOne({ user: req.user._id }).lean();
  return res.json({ success: true, data: profile || { teachingCombinations: [] } });
});

// Teacher dashboard is strictly scoped to the authenticated teacher's approved relationships.
exports.getTeacherDashboard = asyncHandler(async (req, res) => {
  if (req.user.role !== "teacher") return res.status(403).json({ success: false, message: "Teacher access required." });
  const [parents, enrollments] = await Promise.all([
    TeacherParent.find({ teacher: req.user._id, status: "approved" }).select("parent").lean(),
    TeacherStudent.find({ teacher: req.user._id, status: "approved" }).populate("child", "name age grade").lean()
  ]);
  const uniqueParentIds = [...new Set(parents.map(x => String(x.parent)))];
  const uniqueChildren = new Map();
  enrollments.forEach(e => { if (e.child?._id) uniqueChildren.set(String(e.child._id), e.child); });
  const Paper = require("../models/paper.model");
  const childIds = [...uniqueChildren.keys()];
  const [paperCount, learningCycleCount, manualCount] = await Promise.all([
    Paper.countDocuments({ authorId: String(req.user._id), isDeleted: false }),
    Paper.countDocuments({ authorId: String(req.user._id), isDeleted: false, generationSource: "learning_cycle" }),
    Paper.countDocuments({ authorId: String(req.user._id), isDeleted: false, generationSource: "manual" })
  ]);
  return res.json({ success: true, data: {
    summary: { parentCount: uniqueParentIds.length, studentCount: uniqueChildren.size, paperCount, learningCycleCount, manualCount },
    students: [...uniqueChildren.values()],
    recentPapers: await Paper.find({ authorId: String(req.user._id), isDeleted: false }).select("subject className chapter_from paperStatus generationSource createdAt").sort({ createdAt: -1 }).limit(10).lean()
  }});
});


// Child dashboard relationship summary. The child identity is derived from the
// authenticated account; a client-supplied childId is deliberately not accepted.
exports.getChildRelationships = asyncHandler(async (req, res) => {
  if (!['child', 'student'].includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Child/student access required.' });
  }
  const childId = req.user.childProfile?._id || req.user.childProfile;
  if (!childId) return res.status(400).json({ success: false, message: 'Child profile is not linked to this login.' });
  const enrollments = await TeacherStudent.find({ child: childId })
    .populate('teacher', 'name email mobile approvalStatus isActive')
    .populate('subject', 'name subjectName')
    .sort({ isPrimaryTeacher: -1, createdAt: -1 }).lean();
  const relationships = enrollments.map((item) => ({
    _id: item._id,
    teacher: item.teacher,
    subject: item.subject,
    grade: item.grade,
    status: item.status,
    isPrimaryTeacher: Boolean(item.isPrimaryTeacher),
    approvedAt: item.approvedAt,
  }));
  return res.json({ success: true, data: relationships });
});
