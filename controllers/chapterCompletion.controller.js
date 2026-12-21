const mongoose = require("mongoose");
const ChapterCompletion = require("../models/chapterCompletion.model");
const LearningCycleAttempt = require("../models/learningCycleAttempt.model");
const Children = require("../models/child.model");
const Paper = require("../models/paper.model");
const { getGenerateQuestion } = require("../utils/question.ai");
const clean = (v) => String(v || "").trim();
const ownedChildren = async (req) => {
  const filter = { isDeleted: { $ne: true } };
  if (req.user.role !== "admin") filter.parent = String(req.user.id);
  return Children.find(filter).select("_id name grade").lean();
};

exports.getEligibleStudents = async (req, res) => {
  try {
    const children = await ownedChildren(req);
    const grade = clean(req.query.grade);
    return res.json({ success: true, data: grade ? children.filter(c => clean(c.grade).toLowerCase() === grade.toLowerCase()) : children });
  } catch (e) { console.error(e); return res.status(500).json({ success:false, message:"Unable to load student profiles." }); }
};

exports.createChapterCompletion = async (req, res) => {
  let completion;
  try {
    const { grade, className, subject, syllabus, chapter, language="English", questionCount=10, confidence="", remarks="" } = req.body;
    const selectedGrade = clean(grade || className);
    if (![selectedGrade, subject, syllabus, chapter].every(v => clean(v))) return res.status(400).json({success:false,message:"Grade, syllabus, subject and chapter are required."});
    if (!["parent", "admin"].includes(req.user.role)) return res.status(403).json({success:false,message:"Only parent/admin can mark chapter completion."});
    const count = Number(questionCount);
    if (![5,10,15,20].includes(count)) return res.status(400).json({success:false,message:"Question count must be 5, 10, 15 or 20."});
    const children = await ownedChildren(req);
    if (req.user.role !== "admin" && !children.some(c => clean(c.grade).toLowerCase() === selectedGrade.toLowerCase())) return res.status(403).json({success:false,message:"No student profile in this grade is linked to your account."});
    const identity = { className:selectedGrade, syllabus:clean(syllabus), subject:clean(subject), chapter:clean(chapter) };
    completion = await ChapterCompletion.findOne(identity);
    if (completion && completion.status === "Assessment Ready" && completion.paper) return res.status(200).json({success:true,duplicate:true,message:"A common assessment already exists for this grade and chapter.",data:completion});
    if (!completion) completion = await ChapterCompletion.create({...identity, language:clean(language)||"English", questionCount:count, confidence, remarks:clean(remarks), createdBy:String(req.user.id), completedBy:req.user.role, status:"Generating"});
    else { completion.status="Generating"; completion.generationError=""; await completion.save(); }
    const questions = await getGenerateQuestion({className:selectedGrade,subject:identity.subject,syllabus:identity.syllabus,chapter_from:identity.chapter,language:completion.language,no_of_question:String(completion.questionCount)});
    if (!Array.isArray(questions) || !questions.length) throw new Error("Question generator returned no questions.");
    // This is a shared immutable question source. Student answers are stored only in LearningCycleAttempt.
    const payload = {className:selectedGrade,subject:identity.subject,syllabus:identity.syllabus,chapter_from:identity.chapter,language:completion.language,authorId:String(req.user.id),questions,answers:[],otp:Math.floor(10000+Math.random()*90000),no_of_question:String(completion.questionCount),learningCycleCompletionId:completion._id,paperStatus:"Pending"};
    if (mongoose.Types.ObjectId.isValid(req.user.id)) payload.author=req.user.id;
    const paper = await Paper.create(payload);
    completion.paper=paper._id; completion.status="Assessment Ready"; completion.generationError=""; await completion.save();
    return res.status(201).json({success:true,message:"Common grade-level assessment generated.",data:completion});
  } catch (e) {
    console.error("Learning Cycle generation error:",e);
    if (completion) { completion.status="Generation Failed"; completion.generationError=e.message||"Generation failed"; await completion.save().catch(()=>{}); }
    return res.status(502).json({success:false,message:"Chapter entry could not generate the assessment.",data:completion?{completionId:completion._id,status:completion.status}:undefined});
  }
};

exports.getChapterCompletions = async (req,res) => {
  try { const rows=await ChapterCompletion.find({}).populate("paper","_id subject chapter_from className questions createdAt").sort({createdAt:-1}).limit(200).lean(); return res.json({success:true,data:rows}); }
  catch(e){console.error(e);return res.status(500).json({success:false,message:"Unable to load Learning Cycle records."});}
};

exports.getStudentAssessment = async (req,res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({success:false,message:"Invalid assessment."});
    const children=await ownedChildren(req); const allowed=new Set(children.map(c=>String(c._id)));
    const completion=await ChapterCompletion.findById(id).populate("paper","_id subject syllabus chapter_from className language no_of_question questions");
    if (!completion || completion.status!=="Assessment Ready" || !completion.paper) return res.status(404).json({success:false,message:"Assessment not available."});
    const gradeChildren=children.filter(c=>clean(c.grade).toLowerCase()===clean(completion.className).toLowerCase());
    const studentId=clean(req.query.childId);
    if (!studentId) return res.status(400).json({success:false,message:"Select a student profile first.",students:gradeChildren});
    if (!allowed.has(studentId) || !gradeChildren.some(c=>String(c._id)===studentId)) return res.status(403).json({success:false,message:"Selected student is not eligible for this grade assessment."});
    let attempt=await LearningCycleAttempt.findOne({completion:completion._id,child:studentId});
    if (!attempt) attempt=await LearningCycleAttempt.create({completion:completion._id,paper:completion.paper._id,child:studentId,totalQuestions:(completion.paper.questions||[]).length});
    return res.json({success:true,data:{completion:{_id:completion._id,grade:completion.className,subject:completion.subject,chapter:completion.chapter},paper:completion.paper,attempt}});
  } catch(e){console.error(e);return res.status(500).json({success:false,message:"Unable to open student assessment."});}
};


// Retry only a failed grade-level generation. The common paper remains answer-free.
exports.retryChapterCompletion = async (req, res) => {
  let completion;
  try {
    completion = await ChapterCompletion.findById(req.params.id);
    if (!completion) return res.status(404).json({ success:false, message:"Chapter completion not found." });
    if (!['parent','admin'].includes(req.user.role)) return res.status(403).json({success:false,message:"Not allowed."});
    if (req.user.role !== 'admin') {
      const children = await ownedChildren(req);
      if (!children.some(c => clean(c.grade).toLowerCase() === clean(completion.className).toLowerCase())) return res.status(403).json({success:false,message:"No linked student in this grade."});
    }
    if (completion.status === 'Assessment Ready' && completion.paper) return res.json({success:true,message:"Assessment is already ready.",data:completion});
    completion.status='Generating'; completion.generationError=''; await completion.save();
    const questions = await getGenerateQuestion({className:completion.className,subject:completion.subject,syllabus:completion.syllabus,chapter_from:completion.chapter,language:completion.language,no_of_question:String(completion.questionCount)});
    if (!Array.isArray(questions) || !questions.length) throw new Error('Question generator returned no questions.');
    const payload={className:completion.className,subject:completion.subject,syllabus:completion.syllabus,chapter_from:completion.chapter,language:completion.language,authorId:String(req.user.id),questions,answers:[],otp:Math.floor(10000+Math.random()*90000),no_of_question:String(completion.questionCount),learningCycleCompletionId:completion._id,paperStatus:'Pending'};
    if (mongoose.Types.ObjectId.isValid(req.user.id)) payload.author=req.user.id;
    const paper=await Paper.create(payload); completion.paper=paper._id; completion.status='Assessment Ready'; await completion.save();
    return res.json({success:true,message:'Assessment generated successfully.',data:completion});
  } catch(e) { console.error('SLC retry error:',e); if(completion){completion.status='Generation Failed';completion.generationError=e.message||'Generation failed';await completion.save().catch(()=>{});} return res.status(502).json({success:false,message:'Unable to retry assessment generation.'}); }
};

// Save and evaluate one learner's attempt. Never write answers to the shared Paper.
exports.submitStudentAssessment = async (req,res) => {
  try {
    const { childId, answers=[], timeTaken=0 } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.id) || !mongoose.Types.ObjectId.isValid(childId)) return res.status(400).json({success:false,message:'Valid assessment and student IDs are required.'});
    if (!Array.isArray(answers)) return res.status(400).json({success:false,message:'Answers must be an array.'});
    const children=await ownedChildren(req);
    const child=children.find(c=>String(c._id)===String(childId));
    if (!child) return res.status(403).json({success:false,message:'Selected student profile is not linked to this account.'});
    const completion=await ChapterCompletion.findById(req.params.id);
    if (!completion || completion.status!=='Assessment Ready' || !completion.paper) return res.status(404).json({success:false,message:'Assessment is not available.'});
    if (clean(child.grade).toLowerCase()!==clean(completion.className).toLowerCase()) return res.status(403).json({success:false,message:'Student grade does not match this assessment.'});
    const paper=await Paper.findById(completion.paper).select('questions subject syllabus chapter_from className language');
    if (!paper) return res.status(404).json({success:false,message:'Question paper not found.'});
    let attempt=await LearningCycleAttempt.findOne({completion:completion._id,child:child._id});
    if (!attempt) attempt=await LearningCycleAttempt.create({completion:completion._id,paper:paper._id,child:child._id,totalQuestions:paper.questions.length});
    if (attempt.status==='Submitted' || attempt.status==='Evaluated') return res.status(409).json({success:false,message:'This student has already submitted this initial assessment.',data:attempt});
    const byNumber=new Map(answers.map(a=>[Number(a.questionNumber),String(a.option ?? a.answer ?? '')]));
    let attempted=0, correct=0;
    const normalized=(paper.questions||[]).map(q=>{
      const selected=byNumber.get(Number(q.questionNumber)) ?? '';
      if(selected!=='') attempted++;
      const isCorrect=selected!=='' && String(q.correctAnswer ?? '').trim().toLowerCase()===selected.trim().toLowerCase();
      if(isCorrect) correct++;
      return {questionNumber:Number(q.questionNumber),option:selected,isCorrect};
    });
    const total=paper.questions.length, wrong=Math.max(0,attempted-correct), accuracy=attempted?Math.round(correct/attempted*100):0;
    const nextAction=accuracy>=80?'Move to the next chapter and continue regular revision.':accuracy>=50?'Practise the incorrect questions and review weak topics.':'Review the chapter concepts and use R3 diagnosis for conceptual gaps.';
    attempt.answers=normalized; attempt.totalQuestions=total; attempt.correct=correct; attempt.wrong=wrong; attempt.accuracy=accuracy; attempt.timeTaken=Math.max(0,Number(timeTaken)||0); attempt.status='Evaluated'; attempt.submittedAt=new Date(); await attempt.save();
    return res.json({success:true,message:'Assessment submitted and evaluated.',data:{attempt:{_id:attempt._id,status:attempt.status,totalQuestions:total,attempted,correct,wrong,accuracy,timeTaken:attempt.timeTaken,answers:normalized},insights:{accuracy,nextAction,subject:completion.subject,chapter:completion.chapter,grade:completion.className}}});
  } catch(e) { console.error('SLC submit error:',e); return res.status(500).json({success:false,message:'Unable to submit assessment.'}); }
};
