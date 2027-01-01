const mongoose = require("mongoose");
const Questions = require("../models/questionSchema");
const QuestionAnswer = require("../models/questionAnswer");
const ExpressError = require("../utils/ExpressError");
const Department = require("../models/Department");
const Subject = require("../models/subject");
const {
  cleanupUploadedFiles,
  deleteCloudinaryAssets,
  getCloudinaryAssets,
  getUploadedImages,
  getUploadedPdf,
  rollbackUploadedFiles,
} = require("../config/upload");
const client = require("../config/redisClient");
const { getOrSetCache, clearCache } = require("../utils/cacheHelper");
const { resolveTaxonomy } = require("../utils/taxonomy");
const escapeRegex = (text) => text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");

module.exports.index = async (req, res, next) => {
  let { tag, department, subject } = req.query;
  const query = {};

  const cleanTag = typeof tag === "string" ? tag.trim().toLowerCase() : "";

  if (cleanTag !== "") {
    query.tags = { $in: [new RegExp(escapeRegex(cleanTag), "i")] };
  }

  for (const [field, value] of Object.entries({ department, subject })) {
    if (value) {
      if (typeof value !== "string" || !mongoose.isValidObjectId(value)) {
        return next(new ExpressError(400, `Invalid ${field} filter.`));
      }
      query[field] = value;
    }
  }

  //creating unique cache key for every search query based on the query parameters
  const cacheKey = `questions:index:${JSON.stringify({
    tag: tag ? tag.trim().toLowerCase() : "",
    department: query.department || "",
    subject: query.subject || "",
  })}`;

  const data = await getOrSetCache(cacheKey, 600, async () => {
    if (query.subject && query.department) {
      const subjectMatchesDepartment = await Subject.exists({
        _id: query.subject,
        department: query.department,
      });
      if (!subjectMatchesDepartment) {
        return next(
          new ExpressError(
            400,
            "The selected subject does not belong to the selected department.",
          ),
        );
      }
    }

    return await Questions.find(query)
      .populate("owner")
      .populate("department", "name slug")
      .populate("subject", "name slug")
      .sort({ year: -1, session: -1 })
      .lean();
  });

  if (!data) {
    req.flash("error", "Something went wrong");
    return next(new ExpressError(500, "Internal Server Error."));
  }

  res.render("UI_MAIN/home.ejs", {
    questions: data,
    currentSearchTag: tag || "",
  });
};

module.exports.postQuestion = async (req, res, next) => {
  const {
    title,
    examType,
    batch,
    description,
    department: departmentName,
    subject: subjectName,
    year,
    session,
    tags,
  } = req.body;

  // Process the tags string into an array of strings split by commas (e.g., "bba, math" -> ["bba", "math"])
  let tagsArray = [];

  if (typeof tags === "string" && tags.trim() !== "") {
    tagsArray = [
      ...new Set(
        tags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag !== ""),
      ),
    ];
  }

  try {
    const { department, subject } = await resolveTaxonomy(
      departmentName,
      subjectName,
    );

    const newQuestion = new Questions({
      title,
      examType,
      batch,
      description,
      department: department._id,
      subject: subject._id,
      year: year ? Number(year) : undefined,
      session,
      fileUrl: getUploadedPdf(req),
      imageUrl: getUploadedImages(req),
      tags: tagsArray,
      owner: req.user._id,
    });
    await newQuestion.save();

    await clearCache([
      "questions:index:*",
      `qnotes:departments`,
      `qnotes:dept:${department._id}:subj:*`,
      `qnotes:dept:${department._id}:subj:*:questions`,
    ]);
    req.flash("success", "You successfully upload a question");
    res.redirect("/question");
  } catch (error) {
    await rollbackUploadedFiles(req, error);
    return next(error);
  }
};

module.exports.formForPostQuestion = async (req, res) => {
  const departments = await Department.find({}).sort({ name: 1 }).lean();
  const subjects = await Subject.find({}).sort({ name: 1 }).lean();

  res.render("UI_MAIN/create_question.ejs", {
    departments,
    subjectName: subjects,
  });
};

module.exports.detailQuestion = async (req, res) => {
  let { id } = req.params;
  let info = await Questions.findById(id)
    .populate("owner")
    .populate("department", "name slug")
    .populate("subject", "name slug")
    .populate({
      path: "answers",
      populate: {
        path: "author", // Populates the author for EVERY individual answer
      },
    });

  if (!info) {
    req.flash("error", "Something went wrong");
    return res.redirect("/question");
  }
  res.render("UI_MAIN/questionView.ejs", { question: info });
};

module.exports.deleteQuestionItsAssociates = async (req, res) => {
  let { id } = req.params;
  const question = await Questions.findById(id).populate("answers");

  if (!question) {
    req.flash("error", "Question not found.");
    return res.redirect("/question");
  }

  const assets = getCloudinaryAssets(question);
  for (const answer of question.answers || []) {
    assets.push(...getCloudinaryAssets(answer));
  }
  try {
    await deleteCloudinaryAssets(assets);
  } catch (error) {
    console.error("Question file deletion failed:", error);
    req.flash("error", "Question files could not be removed.");
    throw new ExpressError(502, "Question files could not be removed.");
  }

  if (question.answers && question.answers.length > 0) {
    await QuestionAnswer.deleteMany({ _id: { $in: question.answers } });
  }
  await Questions.findByIdAndDelete(id);

  await clearCache([
    "questions:index:*",
    `qnotes:departments`,
    `qnotes:dept:${question.department}:subj:${question.subject}`,
    `qnotes:dept:${question.department}:subj:${question.subject}:questions`,
  ]);

  req.flash(
    "success",
    "Question and it's related answer successfully deleted.",
  );
  res.redirect("/question");
};

module.exports.editQuestionsForm = async (req, res) => {
  let { id } = req.params;
  const [question, departments] = await Promise.all([
    Questions.findById(id)
      .populate("department", "name slug")
      .populate("subject", "name slug"),
    Department.find({}).sort({ name: 1 }).lean(),
  ]);
  if (!question) {
    req.flash("error", "Question not found.");
    throw new ExpressError(404, "Question not found.");
  }
  res.render("UI_MAIN/edit_question.ejs", { question, departments });
};

module.exports.postUpdatedQuestion = async (req, res) => {
  const { id } = req.params;
  if (!req.body) {
    await cleanupUploadedFiles(req);
    req.flash("error", "Something went wrong");
    throw new ExpressError(400, "send valid data.");
  }
  const {
    title,
    examType,
    batch,
    description,
    department: departmentName,
    subject,
    year,
    session,
    tags,
  } = req.body;

  let question;
  try {
    question = await Questions.findById(id);
  } catch (error) {
    return await rollbackUploadedFiles(req, error);
  }
  if (!question) {
    await cleanupUploadedFiles(req);
    req.flash("error", "Question not found.");
    throw new ExpressError(404, "Question not found.");
  }

  const oldDepartmentId = question.department.toString();
  const oldSubjectId = question.subject.toString();

  const newImages = getUploadedImages(req);
  const newPdf = getUploadedPdf(req);
  const previousAssets = getCloudinaryAssets({
    imageUrl: newImages ? question.imageUrl : undefined,
    fileUrl: newPdf ? question.fileUrl : undefined,
  });

  try {
    const taxonomy = await resolveTaxonomy(
      departmentName,
      subject,
      question.department,
    );
    question.title = title;
    question.examType = examType;
    question.batch = batch;
    question.description = description;
    question.department = taxonomy.department._id;
    question.subject = taxonomy.subject._id;
    question.year = year ? Number(year) : undefined;
    question.session = session;
    if (typeof tags === "string" && tags.trim() !== "") {
      question.tags = [
        ...new Set(
          tags
            .split(",")
            .map((tag) => tag.trim())
            .filter((tag) => tag !== ""),
        ),
      ];
    }
  } catch (error) {
    return await rollbackUploadedFiles(req, error);
  }
  if (newImages) question.imageUrl = newImages;
  if (newPdf) question.fileUrl = newPdf;

  try {
    await question.save();
  } catch (error) {
    return await rollbackUploadedFiles(req, error);
  }

  const newDepartmentId = question.department?.toString();
  const newSubjectId = question.subject?.toString();

  const keysToClear = new Set([
    "questions:index:*",
    "qnotes:departments",
    `qnotes:dept:${newDepartmentId}:subj:${newSubjectId}`,
    `qnotes:dept:${newDepartmentId}:subj:${newSubjectId}:questions`,
    `question:detail:${id}`,
  ]);

  if (oldDepartmentId && oldSubjectId) {
    keysToClear.add(`qnotes:dept:${oldDepartmentId}:subj:${oldSubjectId}`);
    keysToClear.add(
      `qnotes:dept:${oldDepartmentId}:subj:${oldSubjectId}:questions`,
    );
  }

  await clearCache([...keysToClear]);

  try {
    if (previousAssets.length > 0) {
      await deleteCloudinaryAssets(previousAssets);
    }
  } catch (error) {
    console.error("Previous question file cleanup failed:", error);
    req.flash(
      "error",
      "Question updated, but previous files could not be removed.",
    );
    throw new ExpressError(
      502,
      "Question updated, but previous files could not be removed.",
    );
  }
  // Redirect the user back to the detailed single view page to confirm changes
  req.flash("success", "Question updated successfully");
  res.redirect(`/question/${id}`);
};
