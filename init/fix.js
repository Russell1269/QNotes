const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const path = require("path");
if (process.env.NODE_ENV !== "production") {
  require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
}

const mongoose = require("mongoose");
const Subject = require("../models/subject");
const Question = require("../models/questionSchema");

const databaseUrl = process.env.ATLAS_DB_URL;

async function syncQuestionDepartments() {
  await mongoose.connect(databaseUrl);
  try {
    const questions = await Question.find({}).lean();
    let fixedCount = 0;

    for (const q of questions) {
      const sub = await Subject.findById(q.subject).lean();
      if (!sub) {
        console.warn(`Question ${q._id} ("${q.title}") points to missing subject ${q.subject}`);
        continue;
      }

      // If question.department does not match subject.department, align them
      if (!q.department || q.department.toString() !== sub.department.toString()) {
        await Question.updateOne(
          { _id: q._id },
          { $set: { department: sub.department } }
        );
        console.log(`Synced Question "${q.title}" (${q._id}) -> Dept ${sub.department}`);
        fixedCount++;
      }
    }

    console.log(`\nFinished! Synced ${fixedCount} mismatched question(s).`);
  } finally {
    await mongoose.disconnect();
  }
}

syncQuestionDepartments().catch(console.error);
