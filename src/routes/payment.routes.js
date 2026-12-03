const express = require("express");

const router = express.Router();

const controller = require("../controllers/payment.controller");
const auth = require("../middlewares/auth.middleware");

// CREATE RAZORPAY ORDER
router.post(
  "/create-order",
  auth,
  controller.createOrder
);

// VERIFY RAZORPAY PAYMENT
router.post(
  "/verify-payment",
  auth,
  controller.verifyPayment
);

// LEGACY SAVE POST ENDPOINT
// Disabled until server-side payment authorization is implemented.
router.post(
  "/save-post",
  auth,
  (req, res) => {
    return res.status(403).json({
      success: false,
      message: "Use the authorized post creation endpoint"
    });
  }
);

module.exports = router;