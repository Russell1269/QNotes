const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const path = require("path");

if (process.env.NODE_ENV !== "production") {
  require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
}

const mongoose = require("mongoose");
const {
  mergeAllTaxonomy,
  withTaxonomyTransaction,
} = require("../utils/taxonomyMerge");

async function mergeTaxonomy() {
  const databaseUrl = process.env.ATLAS_DB_URL;
  if (!databaseUrl) {
    throw new Error(
      "ATLAS_DB_URL must be set before running the taxonomy merge.",
    );
  }

  await mongoose.connect(databaseUrl);
  try {
    const result = await withTaxonomyTransaction(mergeAllTaxonomy);
    console.log(
      `Taxonomy merge complete. Merged ${result.mergedDepartments} department(s) and ${result.mergedSubjects} subject(s), updated ${result.updatedQuestions} question reference(s), and preserved ${result.preservedCounts[0]} question(s), ${result.preservedCounts[1]} answer(s), ${result.preservedCounts[2]} report(s), and ${result.preservedCounts[3]} user(s).`,
    );
    return result;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  mergeTaxonomy().catch((error) => {
    console.error("Taxonomy merge failed:", error);
    process.exitCode = 1;
  });
}

module.exports = mergeTaxonomy;
