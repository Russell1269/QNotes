const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const subjectSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  normalizedName: {
    type: String,
    required: true,
    trim: true,
  },
  slug: {
    type: String,
    required: true,
    trim: true,
  },
  slugAliases: {
    type: [String],
    default: [],
  },
  department: {
    type: Schema.Types.ObjectId,
    ref: "Department",
    required: true,
  },
}, {
  timestamps: true,
});

subjectSchema.index(
  { department: 1, normalizedName: 1 },
  {
    unique: true,
    partialFilterExpression: { normalizedName: { $type: "string" } },
  },
);
subjectSchema.index({ department: 1, slug: 1 }, { unique: true });

module.exports = mongoose.model("Subject", subjectSchema);
