const User = require("../models/user.model");
const TeacherProfile = require("../models/teacherProfile.model");
const TeacherStudent = require("../models/teacherStudent.model");
const Child = require("../models/child.model");

const norm = (v) => String(v || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
// Child grade values are stored as "10" while teacher combinations may be
// stored/displayed as "Class 10", "10th Grade", etc. Compare the class number.
const normalizeClass = (value) => {
  const raw = norm(value);
  const match = raw.match(/\d+/);
  return match ? String(Number(match[0])) : raw.replace(/^(class|grade)\s*/i, "");
};

/**
 * Automatic relationship matching uses ONLY exact Class + Subject.
 * Syllabus, Book and Chapter are deliberately excluded.
 * One relationship is stored per teacher-child pair; matchedSubjects records
 * every subject that qualified that teacher for this child.
 */
async function autoMatchChild(childId) {
  const child = await Child.findOne({ _id: childId, isDeleted: { $ne: true } }).lean();
  if (!child || !child.grade || !Array.isArray(child.topics) || !child.topics.length) {
    return { created: 0, updated: 0, matches: [] };
  }

  const teachers = await User.find({
    role: "teacher",
    isActive: true,
    approvalStatus: { $in: ["approved", "not_required"] },
  }).select("_id schoolProfile").lean();
  if (!teachers.length) return { created: 0, updated: 0, matches: [] };

  const profiles = await TeacherProfile.find({ user: { $in: teachers.map(t => t._id) } })
    .select("user teachingCombinations").lean();
  const teacherById = new Map(teachers.map(t => [String(t._id), t]));
  let created = 0, updated = 0;
  const matches = [];

  for (const profile of profiles) {
    const subjects = new Set();
    for (const combo of (profile.teachingCombinations || [])) {
      if (combo.active === false || normalizeClass(combo.className) !== normalizeClass(child.grade)) continue;
      // Syllabus, Book and Chapter are intentionally not compared.
      for (const childSubject of child.topics) {
        if (norm(combo.subject) === norm(childSubject)) subjects.add(String(childSubject).trim());
      }
    }
    if (!subjects.size) continue;

    const teacher = teacherById.get(String(profile.user));
    const existing = await TeacherStudent.findOne({ teacher: profile.user, child: child._id });
    if (existing) {
      // Never silently reactivate rejected, suspended or ended relationships.
      if (existing.connectionSource === "automatic" && existing.status === "approved") {
        existing.matchedSubjects = [...new Set([...(existing.matchedSubjects || []), ...subjects])];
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
  // Re-evaluate all existing children. This is intentionally idempotent and
  // preserves rejected/suspended/ended relationships.
  const children = await Child.find({ isDeleted: { $ne: true } }).select("_id").lean();
  const results = [];
  for (const child of children) results.push(await autoMatchChild(child._id));
  return results.reduce((a, r) => ({ created: a.created + r.created, updated: a.updated + r.updated }), { created: 0, updated: 0 });
}

async function autoMatchAllChildren() {
  return autoMatchAllChildrenForTeacher(null);
}

module.exports = { autoMatchChild, autoMatchAllChildrenForTeacher, autoMatchAllChildren };
