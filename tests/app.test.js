const { describe, it } = require("node:test");
const assert = require("node:assert");

describe("QNotes Basic Sanity & Validation Tests", () => {
  
  it("should verify environment and basic math", () => {
    assert.strictEqual(1 + 1, 2);
  });

  it("should validate OTP trimming and string comparison logic", () => {
    const dbOtp = 123456;
    const userInput = " 123456 ";
    const isValid = String(dbOtp) === String(userInput).trim();
    
    assert.strictEqual(isValid, true);
  });

});
