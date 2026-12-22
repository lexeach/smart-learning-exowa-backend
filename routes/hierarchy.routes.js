const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const hierarchy = require('../controllers/hierarchy.controller');

// Teacher self-registration is public; every other hierarchy operation is authenticated.
router.post('/teachers/register', hierarchy.registerTeacher);
router.post('/parents/register', hierarchy.registerParent);
router.get('/admin/approvals', protect, authorize('admin'), hierarchy.listAdminApprovals);
router.patch('/admin/approvals/:requestId', protect, authorize('admin'), hierarchy.decideAdminApproval);
router.get('/teacher/profile', protect, authorize('teacher'), hierarchy.getTeacherProfile);
router.patch('/admin/parents/:parentId', protect, authorize('admin'), hierarchy.updateAdminParent);
router.get('/admin/parents/:parentId', protect, authorize('admin'), hierarchy.getAdminParent);
router.get('/admin/parents', protect, authorize('admin'), hierarchy.listAdminParents);
router.patch('/admin/teachers/:teacherId', protect, authorize('admin'), hierarchy.updateAdminTeacher);
router.get('/admin/teachers/:teacherId', protect, authorize('admin'), hierarchy.getAdminTeacher);
router.get('/admin/teachers', protect, authorize('admin'), hierarchy.listAdminTeachers);
router.post('/teacher/parents/invite', protect, authorize('teacher'), hierarchy.inviteParent);
router.get('/teacher/approvals', protect, authorize('teacher'), hierarchy.listTeacherApprovals);
router.patch('/teacher/approvals/:requestId', protect, authorize('teacher'), hierarchy.decideTeacherApproval);
router.post('/parent/child-enrollments', protect, authorize('parent'), hierarchy.requestChildEnrollment);
router.get('/relationships', protect, hierarchy.getMyTeacherParents);
router.get('/parent/child-teacher-relationships', protect, authorize('parent'), hierarchy.getParentChildTeacherRelationships);
router.get('/teacher/dashboard', protect, authorize('teacher'), hierarchy.getTeacherDashboard);
router.get('/child/relationships', protect, authorize('child', 'student'), hierarchy.getChildRelationships);

module.exports = router;
