const { describe, it } = require("node:test");
const assert = require("node:assert");

// আপনার আসল ফাইল থেকে ইম্পোর্ট (schema.js এবং utils/middleware.js-এর export নামের সাথে মিলিয়ে নেবেন)
const { questionJoiSchema } = require("../schema");
const { isLoggedIn, isAdmin } = require("../utils/middleware");

// ১. Joi Validation Schema Tests
describe("Joi Validation Schema Tests", () => {
  it("should pass when valid question data is provided", () => {
    const validData = {
      title: "What is the time complexity of Binary Search?",
      examType: "Final",
      batch: "2024",
      department: "Computer Science",
      subject: "Data Structures",
      year: 2026,
      session: "Fall",
      tags: "algorithm, search",
    };

    const { error } = questionJoiSchema.validate(validData);
    assert.strictEqual(error, undefined);
  });

  it("should fail when required fields are missing or invalid", () => {
    const invalidData = {
      title: "",
    };

    const { error } = questionJoiSchema.validate(invalidData);
    assert.ok(error, "Expected validation error for invalid data");
  });

  it("should block unexpected/malicious fields", () => {
    const maliciousData = {
      title: "Valid Question Title",
      department: "CSE",
      subject: "Algorithms",
      isAdmin: true,
    };

    const { error } = questionJoiSchema.validate(maliciousData);
    assert.ok(error, "Expected validation error for unknown field");
  });
});

// ২. Route Authorization Middleware Tests
describe("Route Authorization Middleware Tests", () => {
  it("should redirect unauthenticated user to /login", () => {
    let redirectedTo = null;
    const req = {
      isAuthenticated: () => false,
      originalUrl: "/question/new",
      session: {},
      flash: () => {},
    };
    const res = {
      redirect: (url) => {
        redirectedTo = url;
      },
    };
    let nextCalled = false;

    isLoggedIn(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(redirectedTo, "/login");
    assert.strictEqual(nextCalled, false);
  });

  it("should allow authenticated user to proceed", () => {
    const req = {
      isAuthenticated: () => true,
      flash: () => {},
    };
    const res = { redirect: () => {} };
    let nextCalled = false;

    isLoggedIn(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, true);
  });

  it("should block non-admin user from admin routes", () => {
    let redirectedTo = null;
    const req = {
      user: { _id: "123", role: "student" },
      isAuthenticated: () => true,
      flash: () => {},
    };
    const res = {
      redirect: (url) => {
        redirectedTo = url;
      },
    };
    let nextCalled = false;

    isAdmin(req, res, () => {
      nextCalled = true;
    });

    assert.notStrictEqual(redirectedTo, null);
    assert.strictEqual(nextCalled, false);
  });
});
