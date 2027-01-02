const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const aiChatSchema = new Schema({
  user: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
  },
  messages: [
    {
      role: {
        type: String,
        enum: ["user", "model"],
        required: true,
      },
      text: {
        type: String,
        required: true,
      },
      timestamp: {
        type: Date,
        default: Date.now,
      },
    },
  ],
});

module.exports = mongoose.model("AIChat", aiChatSchema);