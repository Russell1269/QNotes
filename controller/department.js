const mongoose = require("mongoose");
const Department = require("../models/Department");
const Subject = require("../models/subject");
const Questions = require("../models/questionSchema");
const QuestionAnswer = require("../models/questionAnswer");
const ExpressError = require("../utils/ExpressError");
const {
  findEquivalentDepartment,
  findEquivalentSubject,
  findDepartmentByNameOrId,
  findOrCreateDepartment,
  findOrCreateSubject,
  normalizeTaxonomyName,
} = require("../utils/taxonomy");
const {
  mergeDepartmentGroup,
  mergeSubjectGroup,
  withTaxonomyTransaction,
} = require("../utils/taxonomyMerge");
const {
  getCloudinaryAssets,
  deleteCloudinaryAssets,
} = require("../config/upload");
const { getOrSetCache, clearCache } = require("../utils/cacheHelper");

function assertObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw new ExpressError(400, `Invalid ${label} identifier.`);
  }
}

function taxonomyRedirect(section) {
  return `/admin/taxonomy#${section}`;
}

function legacyNamePattern(value) {
  const escapedParts = value
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${escapedParts.join("\\s+")}$`, "i");
}

module.exports.listDepartments = async (req, res) => {
  const cacheKey = `qnotes:departments`;
  const data = await getOrSetCache(cacheKey, 600, async () => {
    return await Department.find({}).sort({ name: 1 }).lean();
  });

  res.render("UI_MAIN/Department/department", { departments: data });
};

module.exports.newDepartment = async (req, res) => {

  const existing = await findDepartmentByNameOrId(req.body.name);
  const department = existing || (await findOrCreateDepartment(req.body.name));

  if(!existing) {
    await clearCache([
      `qnotes:departments`,
      `qnotes:dept:${department._id}:subj:*`,
      `qnotes:dept:${department._id}:subj:*:questions`,
    ]);
  }

  res.status(existing ? 200 : 201).json({
    success: true,
    message: existing
      ? "Department already exists."
      : "Department created successfully.",
    department,
  });
};

module.exports.subjectList = async (req, res) => {
  const department = await Department.findOne({
    $or: [{ slug: req.params.slug }, { slugAliases: req.params.slug }],
  });
  if (!department) {
    req.flash("error", "Department not found!");
    return res.redirect("/departments");
  }
  const subjects = await Subject.find({ department: department._id }).sort({
    name: 1,
  });

const cacheKey = `qnotes:dept:${department._id}:subj`;
  const data = await getOrSetCache(cacheKey, 600, async () => {
    return subjects;
  });

  res.render("UI_MAIN/Subjects/subjects", {
    department,
    subjects: data,
  });
};

module.exports.listOfSubjects = async (req, res, next) => {
  const department = await Department.findOne({
    $or: [{ slug: req.params.slug }, { slugAliases: req.params.slug }],
  });
  if (!department) {
    req.flash("error", "Department not found!");
    return res.redirect("/departments");
  }
  const subject = await Subject.findOne({
    department: department._id,
    $or: [
      { slug: req.params.subjectSlug },
      { slugAliases: req.params.subjectSlug },
    ],
  });
  if (!subject) {
    req.flash("error", "Subject not found!");
    return res.redirect(`/departments/${department.slug}`);
  }

  req.query.department = String(department._id);
  req.query.subject = String(subject._id);

  const cacheKey = `qnotes:dept:${department._id}:subj:${subject._id}`;

  let data = await getOrSetCache(cacheKey, 600, async () => {
    return await Questions.find({
      department: department._id,
      subject: subject._id,
    })
      .populate("subject")
      .populate("department")
      .populate("owner");
  });

  res.render("UI_MAIN/home.ejs", { questions: data });
};

// module.exports.listSubjects = async (req, res) => {
//   if (
//     typeof req.query.department !== "string" ||
//     !req.query.department.trim()
//   ) {
//     throw new ExpressError(400, "Department name is required.");
//   }
//   const department = await findDepartmentByNameOrId(req.query.department);
//   if (!department) {
//     return res.json({ success: true, subjects: [] });
//   }
//   const subjects = await Subject.find({ department: department._id })
//     .sort({ name: 1 })
//     .select("name slug");
//   res.json({ success: true, subjects });
// };

module.exports.adminTaxonomy = async (req, res) => {
  const [
    departments,
    subjects,
    subjectsByDepartment,
    questionsByDepartment,
    questionsBySubject,
  ] = await Promise.all([
    Department.find({}).sort({ name: 1 }).lean(),
    Subject.find({}).populate("department", "name").sort({ name: 1 }),
    Subject.aggregate([{ $group: { _id: "$department", count: { $sum: 1 } } }]),
    Questions.aggregate([
      { $group: { _id: "$department", count: { $sum: 1 } } },
    ]),
    Questions.aggregate([{ $group: { _id: "$subject", count: { $sum: 1 } } }]),
  ]);

  const departmentSubjectCounts = new Map(
    subjectsByDepartment.map((item) => [String(item._id), item.count]),
  );
  const departmentQuestionCounts = new Map(
    questionsByDepartment.map((item) => [String(item._id), item.count]),
  );
  const subjectQuestionCounts = new Map(
    questionsBySubject.map((item) => [String(item._id), item.count]),
  );
  const departmentMergeCandidates = new Map(
    departments.map((department) => [
      String(department._id),
      departments
        .filter(
          (candidate) =>
            String(candidate._id) !== String(department._id) &&
            normalizeTaxonomyName(candidate.name, "Department")
              .normalizedName ===
              normalizeTaxonomyName(department.name, "Department")
                .normalizedName,
        )
        .map((candidate) => ({
          _id: candidate._id,
          name: candidate.name,
        })),
    ]),
  );

  res.render("ADMIN/taxonomy.ejs", {
    departments: departments.map((department) => ({
      ...department,
      subjectCount: departmentSubjectCounts.get(String(department._id)) || 0,
      questionCount: departmentQuestionCounts.get(String(department._id)) || 0,
      mergeCandidates:
        departmentMergeCandidates.get(String(department._id)) || [],
    })),
    subjects: subjects.map((subject) => ({
      ...subject.toObject(),
      questionCount: subjectQuestionCounts.get(String(subject._id)) || 0,
      mergeCandidates: subjects
        .filter(
          (candidate) =>
            !candidate._id.equals(subject._id) &&
            candidate.department &&
            subject.department &&
            candidate.department._id.equals(subject.department._id) &&
            normalizeTaxonomyName(candidate.name, "Subject").normalizedName ===
              normalizeTaxonomyName(subject.name, "Subject").normalizedName,
        )
        .map((candidate) => ({
          _id: candidate._id,
          name: candidate.name,
        })),
    })),
  });
};

module.exports.createDepartment = async (req, res) => {
  const existing = await findDepartmentByNameOrId(req.body.name);
  if (existing) {
    req.flash("error", "A department with that name already exists.");
    return res.redirect(taxonomyRedirect("departments"));
  }
  await findOrCreateDepartment(req.body.name);
  req.flash("success", "Department created successfully.");
  res.redirect(taxonomyRedirect("departments"));
};

module.exports.renameDepartment = async (req, res) => {
  assertObjectId(req.params.departmentId, "department");
  const department = await Department.findById(req.params.departmentId);
  if (!department) throw new ExpressError(404, "Department not found.");

  const normalized = normalizeTaxonomyName(req.body.name, "Department");
  const duplicate = await findEquivalentDepartment(
    normalized.name,
    department._id,
  );
  if (duplicate) {
    req.flash("error", "A department with that name already exists.");
    return res.redirect(taxonomyRedirect("departments"));
  }

  department.name = normalized.name;
  department.normalizedName = normalized.normalizedName;
  try {
    await department.save();
  } catch (error) {
    if (error.code === 11000) {
      req.flash("error", "A department with that name already exists.");
      return res.redirect(taxonomyRedirect("departments"));
    }
    throw error;
  }
  req.flash("success", "Department renamed successfully.");
  res.redirect(taxonomyRedirect("departments"));
};

module.exports.mergeDepartment = async (req, res) => {
  assertObjectId(req.params.departmentId, "department");
  assertObjectId(req.body.targetDepartmentId, "target department");
  const result = await withTaxonomyTransaction(async (session) => {
    const source = await Department.findById(req.params.departmentId).session(
      session,
    );
    const target = await Department.findById(
      req.body.targetDepartmentId,
    ).session(session);
    if (!source || !target) {
      throw new ExpressError(404, "Department not found.");
    }
    if (
      normalizeTaxonomyName(source.name, "Department").normalizedName !==
      normalizeTaxonomyName(target.name, "Department").normalizedName
    ) {
      throw new ExpressError(400, "Only duplicate departments can be merged.");
    }
    return mergeDepartmentGroup(target._id, session);
  });
  req.flash(
    "success",
    `Merged ${result.mergedDepartments} duplicate department(s) and ${result.mergedSubjects} duplicate subject(s).`,
  );
  res.redirect(taxonomyRedirect("departments"));
};

module.exports.deleteDepartment = async (req, res) => {
  assertObjectId(req.params.departmentId, "department");
  const department = await Department.findById(req.params.departmentId);
  if (!department) throw new ExpressError(404, "Department not found.");

  const [subjectCount, questionCount] = await Promise.all([
    Subject.countDocuments({ department: department._id }),
    Questions.collection.countDocuments({
      $or: [
        { department: department._id },
        { department: legacyNamePattern(department.name) },
        { subject: legacyNamePattern(department.name) },
      ],
    }),
  ]);
  if (subjectCount || questionCount) {
    req.flash(
      "error",
      `Department cannot be deleted while it contains ${subjectCount} subject(s) or ${questionCount} question(s).`,
    );
    return res.redirect(taxonomyRedirect("departments"));
  }

  await Department.findByIdAndDelete(department._id);
  req.flash("success", "Department deleted successfully.");
  res.redirect(taxonomyRedirect("departments"));
};

module.exports.createSubject = async (req, res) => {
  assertObjectId(req.body.department, "department");
  const department = await Department.findById(req.body.department);
  if (!department) throw new ExpressError(404, "Department not found.");

  const normalized = normalizeTaxonomyName(req.body.name, "Subject");
  const existing = await findEquivalentSubject(normalized.name, department._id);
  if (existing) {
    req.flash("error", "That subject already exists in this department.");
    return res.redirect(taxonomyRedirect("subjects"));
  }
  await findOrCreateSubject(normalized.name, department);
  req.flash("success", "Subject created successfully.");
  res.redirect(taxonomyRedirect("subjects"));
};

module.exports.renameSubject = async (req, res) => {
  assertObjectId(req.params.subjectId, "subject");
  const subject = await Subject.findById(req.params.subjectId);
  if (!subject) throw new ExpressError(404, "Subject not found.");

  const normalized = normalizeTaxonomyName(req.body.name, "Subject");
  const duplicate = await findEquivalentSubject(
    normalized.name,
    subject.department,
    subject._id,
  );
  if (duplicate) {
    req.flash("error", "That subject already exists in this department.");
    return res.redirect(taxonomyRedirect("subjects"));
  }

  subject.name = normalized.name;
  subject.normalizedName = normalized.normalizedName;
  try {
    await subject.save();
  } catch (error) {
    if (error.code === 11000) {
      req.flash("error", "That subject already exists in this department.");
      return res.redirect(taxonomyRedirect("subjects"));
    }
    throw error;
  }
  req.flash("success", "Subject renamed successfully.");
  res.redirect(taxonomyRedirect("subjects"));
};

module.exports.mergeSubject = async (req, res) => {
  assertObjectId(req.params.subjectId, "subject");
  assertObjectId(req.body.targetSubjectId, "target subject");
  const result = await withTaxonomyTransaction(async (session) => {
    const source = await Subject.findById(req.params.subjectId).session(
      session,
    );
    const target = await Subject.findById(req.body.targetSubjectId).session(
      session,
    );
    if (!source || !target) {
      throw new ExpressError(404, "Subject not found.");
    }
    if (
      !source.department.equals(target.department) ||
      normalizeTaxonomyName(source.name, "Subject").normalizedName !==
        normalizeTaxonomyName(target.name, "Subject").normalizedName
    ) {
      throw new ExpressError(
        400,
        "Only duplicate subjects in the same department can be merged.",
      );
    }
    return mergeSubjectGroup(target._id, session);
  });
  req.flash("success", `Merged ${result.mergedSubjects} duplicate subject(s).`);
  res.redirect(taxonomyRedirect("subjects"));
};

module.exports.deleteSubject = async (req, res) => {
  const { subjectId } = req.params;
  assertObjectId(subjectId, "subject");

  const subject = await Subject.findById(subjectId);
  if (!subject) throw new ExpressError(404, "Subject not found.");

  const [subjectQuestionCount] = await Promise.all([
    Questions.countDocuments({ subject: subject._id }),
  ]);
  if (subjectQuestionCount > 0) {
    req.flash(
      "error",
      `Subject cannot be deleted while ${subjectQuestionCount} question(s) reference it.`,
    );
    return res.redirect(taxonomyRedirect("subjects"));
  }

  const questions = await Questions.find({ subject: subject._id }).populate(
    "answers",
  );
  const rade = [];
  const answerIdsToDelete = [];
  const questionIdsToDelete = [];

  for (const question of questions) {
    questionIdsToDelete.push(question._id);

    if (typeof getCloudinaryAssets === "function") {
      rade.push(...getCloudinaryAssets(question));
    }

    if (question.answers && question.answers.length > 0) {
      for (const answer of question.answers) {
        answerIdsToDelete.push(answer._id);
        if (typeof getCloudinaryAssets === "function") {
          rade.push(...getCloudinaryAssets(answer));
        }
      }
    }
  }

  if (rade.length > 0) {
    try {
      await deleteCloudinaryAssets(rade);
    } catch (error) {
      req.flash("error", "Cloudinary Assets deletation faild.");
      throw new ExpressError(
        502,
        "Associated question/answer files could not be removed from storage.",
      );
    }
  }

  if (answerIdsToDelete.length > 0) {
    await QuestionAnswer.deleteMany({ _id: { $in: answerIdsToDelete } });
  }

  if (questionIdsToDelete.length > 0) {
    await Questions.deleteMany({ _id: { $in: questionIdsToDelete } });
  }

  // const assets = getCloudinaryAssets(question);
  // for (const answer of question.answers || []) {
  //   assets.push(...getCloudinaryAssets(answer));
  // }
  // try {
  //   await deleteCloudinaryAssets(assets);
  // } catch (error) {
  //   console.error("Question file deletion failed:", error);
  //   req.flash("error", "Question files could not be removed.");
  //   throw new ExpressError(502, "Question files could not be removed.");
  // }

  // if (question.answers && question.answers.length > 0) {
  //   await QuestionAnswer.deleteMany({ _id: { $in: question.answers } });
  // }
  // // await Questions.findByIdAndDelete(id);
  // // req.flash(
  // //   "success",
  // //   "Question and it's related answer successfully deleted.",
  // // );

  // await Questions.deleteMany({ subject: subject._id });
  await Subject.findByIdAndDelete(subject._id);
  req.flash("success", "Subject deleted successfully.");
  res.redirect(taxonomyRedirect("subjects"));
};
