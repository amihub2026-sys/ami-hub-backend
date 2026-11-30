const express = require("express");
const router = express.Router();

const authController = require("../controllers/auth.controller");
const protect = require("../middlewares/auth.middleware");

// GOOGLE AUTH CONTROLLER - NEW
const googleAuthController = require(
    "../controllers/google-auth.controller"
);

// EXISTING REGISTER
router.post("/register", authController.register);

// EXISTING LOGIN
router.post("/login", authController.login);

// EXISTING ADMIN LOGIN
router.post("/admin-login", authController.adminLogin);

// EXISTING MOBILE OTP
router.post(
    "/send-otp",
    authController.sendOtp
);

router.post(
    "/verify-otp",
    authController.verifyOtp
);

// GOOGLE LOGIN - NEW
router.post(
    "/google-login",
    googleAuthController.googleLogin
);

// EXISTING PROFILE
router.get(
    "/profile",
    protect,
    authController.getProfile
);

module.exports = router;