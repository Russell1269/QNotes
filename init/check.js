require("dotenv").config();
const mongoose = require("mongoose");
const Question = require("../models/questionSchema");
const Subject = require("../models/subject");

const DB_URL = process.env.ATLASDB_URL || "mongodb://127.0.0.1:27017/qnotes";

async function inspectLegacyData() {
  try {
    await mongoose.connect(DB_URL);
    console.log("MongoDB-এর সাথে যুক্ত হয়েছে...");

    // যেসব প্রশ্নে 'subject' এখনো String হিসেবে আছে শুধু সেগুলো খুঁজুন
    const legacyQuestions = await Question.find({
      subject: { $type: "string" },
    }).lean();

    console.log(`মোট ${legacyQuestions.length}টি পুরনো প্রশ্ন পাওয়া গেছে যেখানে subject এখনো String।\n`);

    // ইউনিক সাবজেক্ট নামগুলো গণনা করুন
    const uniqueStrings = {};
    legacyQuestions.forEach((q) => {
      const name = q.subject.trim();
      uniqueStrings[name] = (uniqueStrings[name] || 0) + 1;
    });

    console.log("পুরনো প্রশ্নগুলোতে পাওয়া সাবজেক্টের নামসমূহ:");
    console.table(uniqueStrings);

    // তুলনা করার জন্য Subject কালেকশনের আসল নামগুলো দেখুন
    const validSubjects = await Subject.find({}).populate("department").lean();
    console.log("\nআপনার Subject কালেকশনে থাকা বৈধ সাবজেক্টসমূহ:");
    validSubjects.forEach((sub) => {
      console.log(`- "${sub.name}" (Dept: ${sub.department?.name || "None"}) -> ID: ${sub._id}`);
    });
  } catch (err) {
    console.error("এরর হয়েছে:", err);
  } finally {
    await mongoose.connection.close();
  }
}

inspectLegacyData();