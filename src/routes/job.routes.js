const express = require("express");

const router = express.Router();

const controller = require("../controllers/job.controller");

const auth = require("../middlewares/auth.middleware");


// ==========================================
// CREATE JOB
// ==========================================

router.post(
  "/",
  auth,
  controller.createJob
);


// ==========================================
// GET ALL AVAILABLE JOBS - PUBLIC
// ==========================================

router.get(
  "/",
  controller.getJobs
);


// ==========================================
// GET USER'S POSTED JOBS
// ==========================================

router.get(
  "/my-jobs",
  auth,
  controller.getMyJobs
);


// ==========================================
// GET SINGLE JOB - PUBLIC
// ==========================================

router.get(
  "/:id",
  controller.getJobById
);


// ==========================================
// UPDATE JOB
// ==========================================

router.put(
  "/:id",
  auth,
  controller.updateJob
);


// ==========================================
// DELETE JOB
// ==========================================

router.delete(
  "/:id",
  auth,
  controller.deleteJob
);


module.exports = router;