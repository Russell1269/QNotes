const mongoose = require("mongoose");
const Department = require("../models/Department");
const Subject = require("../models/subject");
const Question = require("../models/questionSchema");
const QuestionAnswer = require("../models/questionAnswer");
const Report = require("../models/reports");
const User = require("../models/user");
const ExpressError = require("./ExpressError");
const { normalizeTaxonomyName } = require("./taxonomy");

function stableOrder(left, right) {
  const leftDate = left.createdAt ? new Date(left.createdAt).getTime() : 0;
  const rightDate = right.createdAt ? new Date(right.createdAt).getTime() : 0;
  return leftDate - rightDate || String(left._id).localeCompare(String(right._id));
}

function groupBy(records, keyFor) {
  const groups = new Map();
  for (const record of records) {
    const key = keyFor(record);
    const group = groups.get(key) || [];
    group.push(record);
    groups.set(key, group);
  }
  return groups;
}

function taxonomyKey(record, label) {
  return normalizeTaxonomyName(record.name, label).normalizedName;
}

function preservedSlugs(records, keeper) {
  const slugs = new Set();
  for (const record of records) {
    if (record.slug) slugs.add(record.slug);
    for (const slug of record.slugAliases || []) {
      if (slug) slugs.add(slug);
    }
  }
  slugs.delete(keeper.slug);
  return [...slugs];
}

function assertNoSlugCollisions(groups, allRecords, label) {
  const ownerBySlug = new Map();
  for (const [groupKey, records] of groups) {
    for (const record of records) {
      const slugs = [record.slug, ...(record.slugAliases || [])].filter(Boolean);
      for (const slug of slugs) {
        const owner = ownerBySlug.get(slug);
        if (owner && owner !== groupKey) {
          throw new ExpressError(
            409,
            `Cannot merge ${label.toLowerCase()} records because slug "${slug}" would identify more than one record.`,
          );
        }
        ownerBySlug.set(slug, groupKey);
      }
    }
  }

  const memberIds = new Set(
    [...groups.values()].flat().map((record) => String(record._id)),
  );
  for (const record of allRecords) {
    if (memberIds.has(String(record._id))) continue;
    const slugs = [record.slug, ...(record.slugAliases || [])].filter(Boolean);
    for (const slug of slugs) {
      if (ownerBySlug.has(slug)) {
        throw new ExpressError(
          409,
          `Cannot merge ${label.toLowerCase()} records because slug "${slug}" is already used by another record.`,
        );
      }
    }
  }
}

async function questionReferenceCounts(field, ids, session) {
  if (!ids.length) return new Map();
  const rows = await Question.aggregate([
    { $match: { [field]: { $in: ids } } },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  ])
    .session(session)
    .exec();
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

function chooseKeeper(records, referenceCounts) {
  return [...records].sort(
    (left, right) =>
      (referenceCounts.get(String(right._id)) || 0) -
        (referenceCounts.get(String(left._id)) || 0) ||
      stableOrder(left, right),
  )[0];
}

async function assertReferenceIntegrity(session) {
  const invalidSubject = await Subject.aggregate([
    {
      $lookup: {
        from: Department.collection.name,
        localField: "department",
        foreignField: "_id",
        as: "matchingDepartment",
      },
    },
    {
      $match: {
        $expr: { $eq: [{ $size: "$matchingDepartment" }, 0] },
      },
    },
    { $limit: 1 },
  ])
    .session(session)
    .exec();
  if (invalidSubject.length) {
    throw new Error(
      `Subject ${invalidSubject[0]._id} references a missing department.`,
    );
  }

  const invalidQuestion = await Question.aggregate([
    {
      $lookup: {
        from: Department.collection.name,
        localField: "department",
        foreignField: "_id",
        as: "matchingDepartment",
      },
    },
    {
      $lookup: {
        from: Subject.collection.name,
        let: {
          questionSubject: "$subject",
          questionDepartment: "$department",
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$_id", "$$questionSubject"] },
                  { $eq: ["$department", "$$questionDepartment"] },
                ],
              },
            },
          },
          { $limit: 1 },
        ],
        as: "matchingSubject",
      },
    },
    {
      $match: {
        $expr: {
          $or: [
            { $eq: [{ $size: "$matchingDepartment" }, 0] },
            { $eq: [{ $size: "$matchingSubject" }, 0] },
          ],
        },
      },
    },
    { $limit: 1 },
  ])
    .session(session)
    .exec();
  if (invalidQuestion.length) {
    throw new Error(
      `Question ${invalidQuestion[0]._id} has a missing or mismatched department/subject reference.`,
    );
  }
}

async function assertUniqueNormalizedNames(session) {
  const duplicateDepartment = await Department.aggregate([
    { $group: { _id: "$normalizedName", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 1 },
  ])
    .session(session)
    .exec();
  if (duplicateDepartment.length) {
    throw new Error(
      `Department normalization still has duplicates for "${duplicateDepartment[0]._id}".`,
    );
  }

  const duplicateSubject = await Subject.aggregate([
    {
      $group: {
        _id: { department: "$department", normalizedName: "$normalizedName" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $limit: 1 },
  ])
    .session(session)
    .exec();
  if (duplicateSubject.length) {
    throw new Error(
      `Subject normalization still has duplicates for "${duplicateSubject[0]._id.normalizedName}".`,
    );
  }
}

async function mergeDepartmentGroup(targetDepartmentId, session) {
  const allDepartments = await Department.find({}).session(session);
  const target = allDepartments.find(
    (department) => String(department._id) === String(targetDepartmentId),
  );
  if (!target) throw new ExpressError(404, "Target department not found.");

  const targetName = normalizeTaxonomyName(target.name, "Department");
  const departments = allDepartments.filter(
    (department) =>
      taxonomyKey(department, "Department") === targetName.normalizedName,
  );
  const departmentIds = departments.map((department) => department._id);
  const duplicateDepartments = departments.filter(
    (department) => !department._id.equals(target._id),
  );

  const departmentGroups = new Map([[targetName.normalizedName, departments]]);
  assertNoSlugCollisions(departmentGroups, allDepartments, "Department");

  const subjects = await Subject.find({
    department: { $in: departmentIds },
  }).session(session);
  const subjectGroups = groupBy(subjects, (subject) =>
    taxonomyKey(subject, "Subject"),
  );
  assertNoSlugCollisions(subjectGroups, subjects, "Subject");

  const subjectCounts = await questionReferenceCounts(
    "subject",
    subjects.map((subject) => subject._id),
    session,
  );
  let mergedSubjects = 0;
  let updatedQuestions = 0;
  const survivingSubjects = [];

  for (const [normalizedName, group] of subjectGroups) {
    const keeper = chooseKeeper(group, subjectCounts);
    const duplicateIds = group
      .filter((subject) => !subject._id.equals(keeper._id))
      .map((subject) => subject._id);

    if (duplicateIds.length) {
      const result = await Question.updateMany(
        { subject: { $in: duplicateIds } },
        { $set: { subject: keeper._id } },
        { session },
      );
      updatedQuestions += result.modifiedCount;

      const remainingReferences = await Question.countDocuments({
        subject: { $in: duplicateIds },
      }).session(session);
      if (remainingReferences) {
        throw new Error(
          `Questions still reference duplicate Subject ${duplicateIds[0]}.`,
        );
      }

      await Subject.deleteMany({ _id: { $in: duplicateIds } }).session(session);
      mergedSubjects += duplicateIds.length;
    }

    survivingSubjects.push({
      keeper,
      normalizedName,
      records: group,
    });
  }

  for (const item of survivingSubjects) {
    item.keeper.name = normalizeTaxonomyName(
      item.keeper.name,
      "Subject",
    ).name;
    item.keeper.normalizedName = item.normalizedName;
    item.keeper.department = target._id;
    item.keeper.slugAliases = preservedSlugs(item.records, item.keeper);
    await item.keeper.save({ session });
  }

  if (duplicateDepartments.length) {
    const result = await Question.updateMany(
      { department: { $in: duplicateDepartments.map((item) => item._id) } },
      { $set: { department: target._id } },
      { session },
    );
    updatedQuestions += result.modifiedCount;

    const remainingQuestions = await Question.countDocuments({
      department: { $in: duplicateDepartments.map((item) => item._id) },
    }).session(session);
    const remainingSubjects = await Subject.countDocuments({
      department: { $in: duplicateDepartments.map((item) => item._id) },
    }).session(session);
    if (remainingQuestions || remainingSubjects) {
      throw new Error(
        "Duplicate department references remain after attempting to move them.",
      );
    }
  }

  await Department.deleteMany({
    _id: { $in: duplicateDepartments.map((item) => item._id) },
  }).session(session);

  target.name = targetName.name;
  target.normalizedName = targetName.normalizedName;
  target.slugAliases = preservedSlugs(departments, target);
  await target.save({ session });

  return {
    mergedDepartments: duplicateDepartments.length,
    mergedSubjects,
    updatedQuestions,
  };
}

async function mergeSubjectGroup(targetSubjectId, session) {
  const target = await Subject.findById(targetSubjectId).session(session);
  if (!target) throw new ExpressError(404, "Target subject not found.");

  const targetName = normalizeTaxonomyName(target.name, "Subject");
  const allSubjects = await Subject.find({
    department: target.department,
  }).session(session);
  const group = allSubjects.filter(
    (subject) =>
      taxonomyKey(subject, "Subject") === targetName.normalizedName,
  );
  if (!group.some((subject) => subject._id.equals(target._id))) {
    throw new Error("The selected subject is not in its own merge group.");
  }

  const groups = new Map([[targetName.normalizedName, group]]);
  assertNoSlugCollisions(groups, allSubjects, "Subject");

  const duplicateIds = group
    .filter((subject) => !subject._id.equals(target._id))
    .map((subject) => subject._id);
  let updatedQuestions = 0;
  if (duplicateIds.length) {
    const result = await Question.updateMany(
      { subject: { $in: duplicateIds } },
      { $set: { subject: target._id } },
      { session },
    );
    updatedQuestions = result.modifiedCount;

    const remainingReferences = await Question.countDocuments({
      subject: { $in: duplicateIds },
    }).session(session);
    if (remainingReferences) {
      throw new Error(
        `Questions still reference duplicate Subject ${duplicateIds[0]}.`,
      );
    }

    await Subject.deleteMany({ _id: { $in: duplicateIds } }).session(session);
  }

  target.name = targetName.name;
  target.normalizedName = targetName.normalizedName;
  target.slugAliases = preservedSlugs(group, target);
  await target.save({ session });

  return {
    mergedSubjects: duplicateIds.length,
    updatedQuestions,
  };
}

async function countProtectedDocuments(session) {
  const models = [Question, QuestionAnswer, Report, User];
  const counts = [];
  for (const model of models) {
    counts.push(await model.countDocuments({}).session(session));
  }
  return counts;
}

async function mergeAllTaxonomy(session) {
  await assertReferenceIntegrity(session);
  const countsBefore = await countProtectedDocuments(session);
  const departments = await Department.find({}).session(session);
  const departmentGroups = groupBy(departments, (department) =>
    taxonomyKey(department, "Department"),
  );
  const questionCounts = await questionReferenceCounts(
    "department",
    departments.map((department) => department._id),
    session,
  );
  const subjectCounts = new Map();
  const subjectCountRows = await Subject.aggregate([
    { $group: { _id: "$department", count: { $sum: 1 } } },
  ])
    .session(session)
    .exec();
  for (const row of subjectCountRows) {
    subjectCounts.set(String(row._id), row.count);
  }

  const summary = {
    mergedDepartments: 0,
    mergedSubjects: 0,
    updatedQuestions: 0,
  };
  for (const group of departmentGroups.values()) {
    const target = [...group].sort(
      (left, right) =>
        (questionCounts.get(String(right._id)) || 0) -
          (questionCounts.get(String(left._id)) || 0) ||
        (subjectCounts.get(String(right._id)) || 0) -
          (subjectCounts.get(String(left._id)) || 0) ||
        stableOrder(left, right),
    )[0];
    const result = await mergeDepartmentGroup(target._id, session);
    summary.mergedDepartments += result.mergedDepartments;
    summary.mergedSubjects += result.mergedSubjects;
    summary.updatedQuestions += result.updatedQuestions;
  }

  await assertReferenceIntegrity(session);
  await assertUniqueNormalizedNames(session);

  const countsAfter = await countProtectedDocuments(session);
  if (countsBefore.some((count, index) => count !== countsAfter[index])) {
    throw new Error(
      "Question, answer, report, or user document counts changed during taxonomy merge.",
    );
  }

  return { ...summary, preservedCounts: countsAfter };
}

async function withTaxonomyTransaction(operation) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(
      () => operation(session),
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      },
    );
  } catch (error) {
    if (
      error.code === 20 ||
      (error.codeName === "IllegalOperation" &&
        /transaction/i.test(error.message || ""))
    ) {
      throw new ExpressError(
        503,
        "Taxonomy merge requires a MongoDB replica set or sharded cluster. No merge was committed.",
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  mergeAllTaxonomy,
  mergeDepartmentGroup,
  mergeSubjectGroup,
  withTaxonomyTransaction,
};
