const path = require("path");
if (process.env.NODE_ENV != "production") {
  require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
}

const mongoose = require("mongoose");
const Department = require("../models/Department");
const Subject = require("../models/subject");
const Question = require("../models/questionSchema");
const QuestionAnswer = require("../models/questionAnswer");
const Report = require("../models/reports");
const User = require("../models/user");
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const {
  findOrCreateDepartment,
  findOrCreateSubject,
} = require("../utils/taxonomy");

const databaseUrl = process.env.ATLAS_DB_URL;

async function hasValidTaxonomyReferences(question) {
  if (
    !mongoose.isValidObjectId(question.department) ||
    !mongoose.isValidObjectId(question.subject)
  ) {
    return false;
  }

  const [department, subject] = await Promise.all([
    Department.findById(question.department),
    Subject.findById(question.subject),
  ]);
  if (!department || !subject || !subject.department.equals(department._id)) {
    throw new Error(
      `Question ${question._id} already contains invalid taxonomy references.`,
    );
  }
  return true;
}

async function migrateTaxonomy() {
  await mongoose.connect(databaseUrl);

  try {
    const collections = [
      Question.collection,
      QuestionAnswer.collection,
      Report.collection,
      User.collection,
    ];
    const countsBefore = await Promise.all(
      collections.map((collection) => collection.countDocuments({})),
    );

    let updatedQuestions = 0;
    for await (const question of Question.collection.find({})) {
      if (await hasValidTaxonomyReferences(question)) continue;

      if (
        typeof question.subject !== "string" ||
        typeof question.title !== "string"
      ) {
        throw new Error(
          `Question ${question._id} is missing the legacy subject or title name required for the specified taxonomy mapping.`,
        );
      }

      const department = await findOrCreateDepartment(question.subject);
      const subject = await findOrCreateSubject(question.title, department);
      await Question.collection.updateOne(
        { _id: question._id },
        {
          $set: {
            department: department._id,
            subject: subject._id,
          },
        },
      );
      updatedQuestions += 1;
    }

    const [invalidQuestion] = await Question.collection
      .aggregate([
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
      .toArray();
    if (invalidQuestion) {
      throw new Error(
        `Question ${invalidQuestion._id} has a missing or mismatched taxonomy reference.`,
      );
    }

    const countsAfter = await Promise.all(
      collections.map((collection) => collection.countDocuments({})),
    );
    if (countsBefore.some((count, index) => count !== countsAfter[index])) {
      throw new Error(
        "Question, answer, report, or user document counts changed during taxonomy migration.",
      );
    }

    console.log(
      `Taxonomy migration complete. Updated ${updatedQuestions} question reference(s); preserved ${countsAfter[0]} question(s), ${countsAfter[1]} answer(s), ${countsAfter[2]} report(s), and ${countsAfter[3]} user(s).`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  migrateTaxonomy().catch((error) => {
    console.error("Taxonomy migration failed:", error);
    process.exitCode = 1;
  });
}

module.exports = migrateTaxonomy;
