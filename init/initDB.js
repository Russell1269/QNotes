if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

const mongoose = require("mongoose");
const Department = require("../models/Department");
const sampleSubjects = require("./data");
const sampleDepartments = require("./deptData");
const {
  findOrCreateDepartment,
  findOrCreateSubject,
} = require("../utils/taxonomy");

const databaseUrl =
  process.env.ATLAS_DB_URL || "mongodb://127.0.0.1:27017/qnotes";

async function seedTaxonomy() {
  await mongoose.connect(databaseUrl);
  try {
    const departmentsBySlug = new Map();
    for (const sample of sampleDepartments) {
      const department = await findOrCreateDepartment(sample.name);
      departmentsBySlug.set(sample.slug, department);
    }

    for (const sample of sampleSubjects) {
      const department = departmentsBySlug.get(sample.departmentSlug);
      if (department) {
        await findOrCreateSubject(sample.name, department);
      }
    }
    console.log("Taxonomy seed completed without removing existing data.");
  } finally {
    await mongoose.disconnect();
  }
}

async function initDepartments() {
  await mongoose.connect(databaseUrl);
  try {
    for (const sample of sampleDepartments) {
      await findOrCreateDepartment(sample.name);
    }
    console.log("Departments seeded without removing existing data.");
  } finally {
    await mongoose.disconnect();
  }
}

module.exports = { seedTaxonomy, initDepartments };

if (require.main === module) {
  seedTaxonomy().catch((error) => {
    console.error("Taxonomy seeding failed:", error);
    process.exitCode = 1;
  });
}
