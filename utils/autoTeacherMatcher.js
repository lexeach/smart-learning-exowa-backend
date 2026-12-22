const User = require("../models/user.model");
const TeacherProfile = require("../models/teacherProfile.model");
const TeacherStudent = require("../models/teacherStudent.model");
const Child = require("../models/child.model");

const norm = (v) => String(v || "").trim().toLocaleLowerCase();

/**
 * Match active/approved teachers against a child using ONLY exact
 * Class + Syllabus + Subject. Book and chapter are intentionally excluded.
 * One TeacherStudent record is created per teacher-child pair, with all
 * matched subject names stored on that relationship.
 */
async function autoMatchChild(childId) {
  const child = await Child.findOne({ _id: childId, isDeleted: { $ne: true } }).lean();
  if (!child || !child.syllabus || !Array.isArray(child.topics) || !child.topics.length) {
    return { created: 0, updated: 0, matches: [] };
  }
  const teachers = await User.find({ role: "teacher", isActive: true, approvalStatus: "approved" }).select("_id schoolProfile").lean();
  if (!teachers.length) return { created: 0, updated: 0, matches: [] };
  const profiles = await TeacherProfile.find({ user: { $in: teachers.map(t => t._id) } }).select("user teachingCombinations").lean();
  const teacherById = new Map(teachers.map(t => [String(t._id), t]));
  let created = 0, updated = 0;
  const matches = [];
  for (const profile of profiles) {
    const subjects = new Set();
    for (const combo of (profile.teachingCombinations || [])) {
      if (combo.active === false) continue;
      if (norm(combo.className) !== norm(child.grade)) continue;
      if (norm(combo.syllabus) !== norm(child.syllabus)) continue;
      // Book is intentionally not read or compared here.
      for (const childSubject of child.topics) {
        if (norm(combo.subject) === norm(childSubject)) subjects.add(String(childSubject).trim());
      }
    }
    if (!subjects.size) continue;
    const teacher = teacherById.get(String(profile.user));
    const existing = await TeacherStudent.findOne({ teacher: profile.user, child: child._id });
    if (existing) {
      // Never silently reactivate a previously rejected/suspended/ended relationship.
      if (existing.connectionSource === "automatic" && existing.status === "approved") {
        existing.matchedSubjects = [...new Set([...(existing.matchedSubjects || []), ...subjects])];
        existing.syllabus = child.syllabus;
        existing.grade = child.grade;
        await existing.save();
        updated += 1;
      }
      matches.push({ teacherId: String(profile.user), subjects: [...subjects], existing: true });
      continue;
    }
    const hasPrimary = await TeacherStudent.exists({ child: child._id, isPrimaryTeacher: true, status: "approved" });
    await TeacherStudent.create({
      teacher: profile.user,
      child: child._id,
      parent: child.owner,
      school: teacher?.schoolProfile || null,
      subject: null,
      grade: child.grade,
      syllabus: child.syllabus,
      matchedSubjects: [...subjects],
      connectionSource: "automatic",
      isPrimaryTeacher: !hasPrimary,
      status: "approved",
      approvedBy: null,
      approvedAt: new Date(),
    });
    created += 1;
    matches.push({ teacherId: String(profile.user), subjects: [...subjects], existing: false });
  }
  return { created, updated, matches };
}

async function autoMatchAllChildrenForTeacher(teacherId) {
  const children = await Child.find({ isDeleted: { $ne: true } }).select("_id").lean();
  const results = [];
  for (const child of children) results.push(await autoMatchChild(child._id));
  return results.reduce((a, r) => ({ created: a.created + r.created, updated: a.updated + r.updated }), { created: 0, updated: 0 });
}

module.exports = { autoMatchChild, autoMatchAllChildrenForTeacher };
