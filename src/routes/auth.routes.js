const express = require("express");
const router = express.Router();

const {
    rateLimit,
    ipKeyGenerator
} = require("express-rate-limit");

const authController = require("../controllers/auth.controller");
const protect = require("../middlewares/auth.middleware");

const googleAuthController = require(
    "../controllers/google-auth.controller"
);

// ==========================================
// OTP IP RATE LIMIT
// ==========================================

const sendOtpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many OTP requests. Try again later."
    }
});

// ==========================================
// MOBILE OTP RESEND LIMIT
// ==========================================

const mobileOtpLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 1,

    keyGenerator: (req) => {

        const mobile = String(
            req.body?.mobile || ""
        ).trim();

        return /^[6-9]\d{9}$/.test(mobile)
            ? `mobile:${mobile}`
            : `ip:${ipKeyGenerator(req.ip)}`;
    },

    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Please wait 60 seconds before requesting another OTP."
    }
});

// ==========================================
// OTP VERIFICATION RATE LIMIT
// ==========================================

const verifyOtpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many verification attempts. Try again later."
    }
});

// EXISTING REGISTER
router.post("/register", authController.register);

// EXISTING LOGIN
router.post("/login", authController.login);

// EXISTING ADMIN LOGIN
router.post("/admin-login", authController.adminLogin);

// MOBILE OTP - 2FACTOR
router.post(
    "/send-otp",
    sendOtpLimiter,
    mobileOtpLimiter,
    authController.sendOtp
);

router.post(
    "/verify-otp",
    verifyOtpLimiter,
    authController.verifyOtp
);

// EXISTING GOOGLE LOGIN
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