const mongoose = require("mongoose");
const Job = require("../models/job.model");


// ==========================================
// GET AUTHENTICATED USER ID
// ==========================================

const getUserId = (req) => {
  return req.user?._id ||
         req.user?.id ||
         req.user?.userId;
};


// ==========================================
// CREATE JOB
// ==========================================

exports.createJob = async (req, res) => {

  try {

    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated"
      });
    }


    const {
      job_title,
      company_name,
      location,
      job_type,
      work_mode,
      salary,
      experience,
      vacancies,
      skills,
      description,
      contact_email,
      contact_phone
    } = req.body;


    // REQUIRED FIELD VALIDATION

    if (
      !job_title ||
      !company_name ||
      !location ||
      !job_type ||
      !salary ||
      !description ||
      !contact_phone
    ) {

      return res.status(400).json({
        success: false,
        message: "Please fill all required fields"
      });

    }


    // CREATE JOB IN MONGODB

    const job = await Job.create({

      userId,

      job_title,
      company_name,
      location,
      job_type,

      work_mode: work_mode || "",

      salary,

      experience: experience || "",

      vacancies: vacancies ?? 1,

      skills: skills || "",

      description,

      contact_email: contact_email || "",

      contact_phone,

      status: "active"

    });


    return res.status(201).json({

      success: true,

      message: "Job posted successfully",

      data: job

    });


  } catch (error) {

    console.error("CREATE JOB ERROR:", error);

    return res.status(
      error.name === "ValidationError" ? 400 : 500
    ).json({

      success: false,

      message:
        error.name === "ValidationError"
          ? error.message
          : "Failed to post job"

    });

  }

};


// ==========================================
// GET ALL AVAILABLE JOBS
// ==========================================

exports.getJobs = async (req, res) => {

  try {

    const { job_type } = req.query;


    const filter = {
      status: "active"
    };


    // FILTER BY JOB TYPE

    if (
      typeof job_type === "string" &&
      job_type &&
      job_type.toLowerCase() !== "all"
    ) {

      filter.job_type = job_type;

    }


    const jobs = await Job.find(filter)

      .sort({
        createdAt: -1
      });


    return res.status(200).json({

      success: true,

      count: jobs.length,

      data: jobs

    });


  } catch (error) {

    console.error("GET JOBS ERROR:", error);

    return res.status(500).json({

      success: false,

      message: "Failed to fetch jobs"

    });

  }

};


// ==========================================
// GET SINGLE JOB
// ==========================================

exports.getJobById = async (req, res) => {

  try {

    const { id } = req.params;


    if (!mongoose.isValidObjectId(id)) {

      return res.status(400).json({
        success: false,
        message: "Invalid job ID"
      });

    }


    const job = await Job.findOne({

      _id: id,

      status: "active"

    });


    if (!job) {

      return res.status(404).json({

        success: false,

        message: "Job not found"

      });

    }


    return res.status(200).json({

      success: true,

      data: job

    });


  } catch (error) {

    console.error("GET JOB ERROR:", error);

    return res.status(500).json({

      success: false,

      message: "Failed to fetch job"

    });

  }

};


// ==========================================
// GET USER'S POSTED JOBS
// ==========================================

exports.getMyJobs = async (req, res) => {

  try {

    const userId = getUserId(req);


    if (!userId) {

      return res.status(401).json({

        success: false,

        message: "User not authenticated"

      });

    }


    const jobs = await Job.find({

      userId: userId

    }).sort({

      createdAt: -1

    });


    return res.status(200).json({

      success: true,

      count: jobs.length,

      data: jobs

    });


  } catch (error) {

    console.error("GET MY JOBS ERROR:", error);

    return res.status(500).json({

      success: false,

      message: "Failed to fetch your jobs"

    });

  }

};


// ==========================================
// UPDATE JOB
// ==========================================

exports.updateJob = async (req, res) => {

  try {

    const userId = getUserId(req);

    const { id } = req.params;


    if (!userId) {

      return res.status(401).json({
        success: false,
        message: "User not authenticated"
      });

    }


    if (!mongoose.isValidObjectId(id)) {

      return res.status(400).json({
        success: false,
        message: "Invalid job ID"
      });

    }


    // ONLY ALLOW APPROVED FIELDS

    const allowedFields = [

      "job_title",
      "company_name",
      "location",
      "job_type",
      "work_mode",
      "salary",
      "experience",
      "vacancies",
      "skills",
      "description",
      "contact_email",
      "contact_phone",
      "status"

    ];


    const updates = {};


    allowedFields.forEach((field) => {

      if (req.body[field] !== undefined) {

        updates[field] = req.body[field];

      }

    });


    // ONLY JOB OWNER CAN UPDATE

    const job = await Job.findOneAndUpdate(

      {
        _id: id,
        userId: userId
      },

      {
        $set: updates
      },

      {
        new: true,
        runValidators: true
      }

    );


    if (!job) {

      return res.status(404).json({

        success: false,

        message: "Job not found or access denied"

      });

    }


    return res.status(200).json({

      success: true,

      message: "Job updated successfully",

      data: job

    });


  } catch (error) {

    console.error("UPDATE JOB ERROR:", error);

    return res.status(
      error.name === "ValidationError" ? 400 : 500
    ).json({

      success: false,

      message:
        error.name === "ValidationError"
          ? error.message
          : "Failed to update job"

    });

  }

};


// ==========================================
// DELETE JOB
// ==========================================

exports.deleteJob = async (req, res) => {

  try {

    const userId = getUserId(req);

    const { id } = req.params;


    if (!userId) {

      return res.status(401).json({
        success: false,
        message: "User not authenticated"
      });

    }


    if (!mongoose.isValidObjectId(id)) {

      return res.status(400).json({
        success: false,
        message: "Invalid job ID"
      });

    }


    // ONLY JOB OWNER CAN DELETE

    const job = await Job.findOneAndDelete({

      _id: id,

      userId: userId

    });


    if (!job) {

      return res.status(404).json({

        success: false,

        message: "Job not found or access denied"

      });

    }


    return res.status(200).json({

      success: true,

      message: "Job deleted successfully"

    });


  } catch (error) {

    console.error("DELETE JOB ERROR:", error);

    return res.status(500).json({

      success: false,

      message: "Failed to delete job"

    });

  }

};