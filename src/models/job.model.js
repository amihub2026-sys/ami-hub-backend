const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    job_title: {
      type: String,
      required: true,
      trim: true
    },

    company_name: {
      type: String,
      required: true,
      trim: true
    },

    location: {
      type: String,
      required: true,
      trim: true
    },

    job_type: {
      type: String,
      required: true,
      trim: true
    },

    work_mode: {
      type: String,
      default: ""
    },

    salary: {
      type: String,
      required: true
    },

    experience: {
      type: String,
      default: ""
    },

    vacancies: {
      type: Number,
      default: 1,
      min: 1
    },

    skills: {
      type: String,
      default: ""
    },

    description: {
      type: String,
      required: true
    },

    contact_email: {
      type: String,
      trim: true,
      lowercase: true,
      default: ""
    },

    contact_phone: {
      type: String,
      required: true,
      trim: true
    },

    status: {
      type: String,
      enum: ["active", "inactive", "closed"],
      default: "active"
    }

  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Job", jobSchema);