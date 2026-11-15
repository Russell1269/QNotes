const sampleSubjects = [
  // Computer Science and Engineering
  { name: "Data Structures and Algorithms", slug: "data-structures-and-algorithms", departmentSlug: "computer-science-and-engineering" },
  { name: "Database Management Systems", slug: "database-management-systems", departmentSlug: "computer-science-and-engineering" },
  { name: "Operating Systems", slug: "operating-systems", departmentSlug: "computer-science-and-engineering" },
  { name: "Object Oriented Programming", slug: "object-oriented-programming", departmentSlug: "computer-science-and-engineering" },
  { name: "Computer Networks", slug: "computer-networks", departmentSlug: "computer-science-and-engineering" },

  // Electrical and Electronic Engineering
  { name: "Electrical Circuits I", slug: "electrical-circuits-1", departmentSlug: "electrical-and-electronic-engineering" },
  { name: "Electronic Devices and Circuits", slug: "electronic-devices-and-circuits", departmentSlug: "electrical-and-electronic-engineering" },
  { name: "Digital Logic Design", slug: "digital-logic-design", departmentSlug: "electrical-and-electronic-engineering" },
  { name: "Signals and Systems", slug: "signals-and-systems", departmentSlug: "electrical-and-electronic-engineering" },

  // Civil Engineering
  { name: "Engineering Mechanics", slug: "engineering-mechanics", departmentSlug: "civil-engineering" },
  { name: "Fluid Mechanics", slug: "fluid-mechanics", departmentSlug: "civil-engineering" },
  { name: "Structural Analysis", slug: "structural-analysis", departmentSlug: "civil-engineering" },

  // Mechanical Engineering
  { name: "Thermodynamics", slug: "thermodynamics", departmentSlug: "mechanical-engineering" },
  { name: "Heat Transfer", slug: "heat-transfer", departmentSlug: "mechanical-engineering" },

  // Business Administration
  { name: "Principles of Accounting", slug: "principles-of-accounting", departmentSlug: "business-administration" },
  { name: "Principles of Marketing", slug: "principles-of-marketing", departmentSlug: "business-administration" },
  { name: "Financial Management", slug: "financial-management", departmentSlug: "business-administration" },

  // Pharmacy
  { name: "Pharmacology", slug: "pharmacology", departmentSlug: "pharmacy" },
  { name: "Organic Pharmacy", slug: "organic-pharmacy", departmentSlug: "pharmacy" },

  // English
  { name: "Introduction to Poetry", slug: "introduction-to-poetry", departmentSlug: "english" },
  { name: "History of English Literature", slug: "history-of-english-literature", departmentSlug: "english" },

  // Law
  { name: "Constitutional Law", slug: "constitutional-law", departmentSlug: "law" },
  { name: "Criminal Law", slug: "criminal-law", departmentSlug: "law" },

  // Architecture
  { name: "Architectural Design Studio", slug: "architectural-design-studio", departmentSlug: "architecture" },
  { name: "History of Architecture", slug: "history-of-architecture", departmentSlug: "architecture" },

  // Mathematics
  { name: "Linear Algebra", slug: "linear-algebra", departmentSlug: "mathematics" },
  { name: "Differential Calculus", slug: "differential-calculus", departmentSlug: "mathematics" },
];

module.exports = sampleSubjects;