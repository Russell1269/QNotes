const { randomUUID } = require("node:crypto");
const Department = require("../models/Department");
const Subject = require("../models/subject");
const ExpressError = require("./ExpressError");

const aliases = [
  {
    type: "Department",
    canonicalName: "Computer Science and Engineering",
    names: [
      "CSE",
      "C.S.E.",
      "C S E",
      "Computer Science & Engineering",
      "Computer Science Engineering",
    ],
  },
  {
    type: "Department",
    canonicalName: "Electrical and Electronic Engineering",
    names: ["EEE", "E.E.E.", "E E E"],
  },
  {
    type: "Subject",
    canonicalName: "Database Management Systems",
    names: ["DBMS", "D.B.M.S.", "D B M S"],
  },
];

function normalizeWords(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const aliasByName = new Map();
for (const alias of aliases) {
  const normalizedName = normalizeWords(alias.canonicalName);
  for (const name of [alias.canonicalName, ...alias.names]) {
    aliasByName.set(`${alias.type}:${normalizeWords(name)}`, {
      name: alias.canonicalName,
      normalizedName,
    });
  }
}

function normalizeTaxonomyName(value, label) {
  if (typeof value !== "string") {
    throw new ExpressError(400, `${label} name is required.`);
  }

  const name = value.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (
    !name ||
    name.length > 100 ||
    !/^[\p{L}\p{N}][\p{L}\p{N}\p{M}\s\p{P}\p{S}]*$/u.test(name)
  ) {
    throw new ExpressError(
      400,
      `${label} must be 1-100 characters and contain letters, numbers, spaces, and punctuation.`,
    );
  }

  const normalizedName = normalizeWords(name);
  const alias = aliasByName.get(`${label}:${normalizedName}`);
  return alias || { name, normalizedName };
}

function createSlug(value) {
  const slug = value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return slug || `item-${randomUUID().slice(0, 8)}`;
}

function isDuplicateKeyError(error) {
  return error && error.code === 11000;
}

function isDuplicateSlugError(error) {
  if (!isDuplicateKeyError(error)) return false;
  if (error.keyPattern && error.keyPattern.slug) return true;
  if (error.keyValue && error.keyValue.slug) return true;
  return typeof error.message === "string" && /\bslug_1\b/.test(error.message);
}

function byStableOrder(left, right) {
  const leftDate = left.createdAt ? new Date(left.createdAt).getTime() : 0;
  const rightDate = right.createdAt ? new Date(right.createdAt).getTime() : 0;
  return (
    leftDate - rightDate || String(left._id).localeCompare(String(right._id))
  );
}

async function findEquivalentRecords(Model, normalized, label, filter = {}) {
  const exactMatches = await Model.find({
    ...filter,
    normalizedName: normalized.normalizedName,
  }).sort({ createdAt: 1, _id: 1 });
  if (exactMatches.length) return exactMatches;

  const records = await Model.find(filter).sort({ createdAt: 1, _id: 1 });
  return records.filter(
    (record) =>
      normalizeTaxonomyName(record.name, label).normalizedName ===
      normalized.normalizedName,
  );
}

async function isSlugAvailable(Model, slug, filter = {}) {
  const query = {
    ...filter,
    $or: [{ slug }, { slugAliases: slug }],
  };
  return !(await Model.exists(query));
}

// async function findOrCreateDepartment(value) {
//   if (value && typeof value !== "string") {
//     if (value._id) {
//       const department = await Department.findById(value._id);
//       if (department) return department;
//       if (typeof value.name === "string") value = value.name;
//       else throw new ExpressError(400, "A valid department is required.");
//     } else if (value._bsontype === "ObjectId") {
//       const department = await Department.findById(value);
//       if (department) return department;
//       throw new ExpressError(400, "A valid department is required.");
//     }
//   }

//   const normalized = normalizeTaxonomyName(value, "Department");
//   let matches = await findEquivalentRecords(
//     Department,
//     normalized,
//     "Department",
//   );
//   if (matches.length) return matches.sort(byStableOrder)[0];

//   const baseSlug = createSlug(normalized.name);
//   for (let attempt = 0; attempt < 5; attempt += 1) {
//     const slug =
//       attempt === 0 ? baseSlug : `${baseSlug}-${randomUUID().slice(0, 8)}`;
//     if (!(await isSlugAvailable(Department, slug))) continue;

//     try {
//       return await Department.create({
//         ...normalized,
//         slug,
//         slugAliases: [],
//       });
//     } catch (error) {
//       if (!isDuplicateKeyError(error)) throw error;
//       matches = await findEquivalentRecords(
//         Department,
//         normalized,
//         "Department",
//       );
//       if (matches.length) return matches.sort(byStableOrder)[0];
//     }
//   }

//   throw new ExpressError(409, "Could not create a unique department.");
// }
async function findOrCreateDepartment(value) {
  if (typeof value === "string" && Department.db.base.isValidObjectId(value)) {
    const department = await Department.findById(value);
    if (department) return department;
  }

  if (value && typeof value !== "string") {
    if (value._id) {
      const department = await Department.findById(value._id);
      if (department) return department;
      if (typeof value.name === "string") value = value.name;
      else throw new ExpressError(400, "A valid department is required.");
    } else if (value._bsontype === "ObjectId") {
      const department = await Department.findById(value);
      if (department) return department;
      throw new ExpressError(400, "A valid department is required.");
    }
  }
  const normalized = normalizeTaxonomyName(value, "Department");
  let matches = await findEquivalentRecords(
    Department,
    normalized,
    "Department",
  );
  if (matches.length) return matches.sort(byStableOrder)[0];

  const baseSlug = createSlug(normalized.name);
  let slugAttempt = 0;
  let lastDuplicateError;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug =
      slugAttempt === 0
        ? baseSlug
        : `${baseSlug}-${randomUUID().slice(0, 8)}`;

    try {
      return await Department.findOneAndUpdate(
        { normalizedName: normalized.normalizedName },
        {
          $setOnInsert: {
            ...normalized,
            slug,
            slugAliases: [],
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      matches = await findEquivalentRecords(
        Department,
        normalized,
        "Department",
      );
      if (matches.length) return matches.sort(byStableOrder)[0];
      lastDuplicateError = error;
      if (isDuplicateSlugError(error)) slugAttempt += 1;
    }
  }

  matches = await findEquivalentRecords(Department, normalized, "Department");
  if (matches.length) return matches.sort(byStableOrder)[0];
  if (lastDuplicateError) throw lastDuplicateError;
  throw new ExpressError(409, "Could not create a unique department.");
}

async function findOrCreateSubject(value, departmentValue) {
  let department;
  if (departmentValue && departmentValue._id) {
    department = departmentValue;
  } else if (departmentValue && departmentValue._bsontype === "ObjectId") {
    department = await Department.findById(departmentValue);
  } else if (
    typeof departmentValue === "string" &&
    Department.db.base.isValidObjectId(departmentValue)
  ) {
    department = await Department.findById(departmentValue);
  } else {
    department = await findDepartmentByNameOrId(departmentValue);
  }
  if (!department) {
    throw new ExpressError(400, "A valid department is required.");
  }
  
  if (typeof value === "string" && Subject.db.base.isValidObjectId(value)) {
    const existingSubject = await Subject.findOne({
      _id: value,
      department: department._id,
    });
    if (existingSubject) return existingSubject;
  }

  if (value && typeof value !== "string" && value._id) {
    const existingSubject = await Subject.findOne({
      _id: value._id,
      department: department._id,
    });
    if (existingSubject) return existingSubject;
    if (typeof value.name === "string") value = value.name;
    else throw new ExpressError(400, "A valid subject is required.");
  } else if (value && value._bsontype === "ObjectId") {
    const existingSubject = await Subject.findOne({
      _id: value,
      department: department._id,
    });
    if (existingSubject) return existingSubject;
    throw new ExpressError(400, "A valid subject is required.");
  }

  const normalized = normalizeTaxonomyName(value, "Subject");
  let matches = await findEquivalentRecords(Subject, normalized, "Subject", {
    department: department._id,
  });
  if (matches.length) return matches.sort(byStableOrder)[0];

  const baseSlug = createSlug(normalized.name);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug =
      attempt === 0 ? baseSlug : `${baseSlug}-${randomUUID().slice(0, 8)}`;
    if (
      !(await isSlugAvailable(Subject, slug, {
        department: department._id,
      }))
    ) {
      continue;
    }

    try {
      return await Subject.create({
        ...normalized,
        slug,
        slugAliases: [],
        department: department._id,
      });
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      matches = await findEquivalentRecords(Subject, normalized, "Subject", {
        department: department._id,
      });
      if (matches.length) return matches.sort(byStableOrder)[0];
    }
  }

  throw new ExpressError(409, "Could not create a unique subject.");
}

// async function findOrCreateDepartment(value) {
//   // ১. যদি value একটি valid ObjectId স্ট্রিং হয় (যেমন <select> ড্রপডাউন থেকে আসলে)
//   if (typeof value === "string" && Department.db.base.isValidObjectId(value)) {
//     const department = await Department.findById(value);
//     if (department) return department;
//   }

//   // ২. যদি value একটি Object বা BSON ObjectId হয়
//   if (value && typeof value !== "string") {
//     if (value._id) {
//       const department = await Department.findById(value._id);
//       if (department) return department;
//       if (typeof value.name === "string") value = value.name;
//       else throw new ExpressError(400, "A valid department is required.");
//     } else if (value._bsontype === "ObjectId") {
//       const department = await Department.findById(value);
//       if (department) return department;
//       throw new ExpressError(400, "A valid department is required.");
//     }
//   }

//   // ৩. নতুন নাম টাইপ করা হলে নরমালাইজ করে খুঁজুন বা তৈরি করুন
//   const normalized = normalizeTaxonomyName(value, "Department");
//   let matches = await findEquivalentRecords(
//     Department,
//     normalized,
//     "Department",
//   );
//   if (matches.length) return matches.sort(byStableOrder)[0];

//   const baseSlug = createSlug(normalized.name);
//   for (let attempt = 0; attempt < 5; attempt += 1) {
//     const slug =
//       attempt === 0 ? baseSlug : `${baseSlug}-${randomUUID().slice(0, 8)}`;
//     if (!(await isSlugAvailable(Department, slug))) continue;

//     try {
//       return await Department.create({
//         ...normalized,
//         slug,
//         slugAliases: [],
//       });
//     } catch (error) {
//       if (!isDuplicateKeyError(error)) throw error;
//       matches = await findEquivalentRecords(
//         Department,
//         normalized,
//         "Department",
//       );
//       if (matches.length) return matches.sort(byStableOrder)[0];
//     }
//   }

//   throw new ExpressError(409, "Could not create a unique department.");
// }

async function resolveTaxonomy(
  departmentValue,
  subjectValue,
  currentDepartment,
) {
  const department = await findOrCreateDepartment(
    departmentValue || currentDepartment,
  );
  const subject = await findOrCreateSubject(subjectValue, department);
  return { department, subject };
}

async function findDepartmentByNameOrId(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  if (Department.db.base.isValidObjectId(value)) {
    const department = await Department.findById(value);
    if (department) return department;
  }
  const normalized = normalizeTaxonomyName(value, "Department");
  const matches = await findEquivalentRecords(
    Department,
    normalized,
    "Department",
  );
  return matches.sort(byStableOrder)[0] || null;
}

async function findEquivalentDepartment(value, excludeId) {
  const normalized = normalizeTaxonomyName(value, "Department");
  const filter = excludeId ? { _id: { $ne: excludeId } } : {};
  const matches = await findEquivalentRecords(
    Department,
    normalized,
    "Department",
    filter,
  );
  return matches.sort(byStableOrder)[0] || null;
}

async function findEquivalentSubject(value, departmentId, excludeId) {
  const normalized = normalizeTaxonomyName(value, "Subject");
  const filter = { department: departmentId };
  if (excludeId) filter._id = { $ne: excludeId };
  const matches = await findEquivalentRecords(
    Subject,
    normalized,
    "Subject",
    filter,
  );
  return matches.sort(byStableOrder)[0] || null;
}

module.exports = {
  createSlug,
  findEquivalentDepartment,
  findEquivalentSubject,
  findDepartmentByNameOrId,
  findOrCreateDepartment,
  findOrCreateSubject,
  normalizeTaxonomyName,
  resolveTaxonomy,
};
