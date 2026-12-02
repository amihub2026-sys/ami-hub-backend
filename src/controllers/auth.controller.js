const authService = require("../services/auth.service");
const otpService = require("../services/otp.service");

const User = require("../models/User");
const OtpSession = require("../models/OtpSession");

const jwt = require("jsonwebtoken");

// ==========================================
// REMOVE PASSWORD FROM RESPONSE
// ==========================================

const safeUser = (user) => {
    const data = user.toObject
        ? user.toObject()
        : { ...user };

    delete data.password;

    return data;
};

// ==========================================
// EXISTING REGISTER
// ==========================================

const register = async (req, res) => {
    try {

        const user = await authService.registerUser(
            req.body
        );

        res.status(201).json({
            success: true,
            message: "User Registered Successfully",
            data: safeUser(user)
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });

    }
};

// ==========================================
// EXISTING LOGIN
// ==========================================

const login = async (req, res) => {
    try {

        const result = await authService.loginUser(
            req.body.identifier,
            req.body.password
        );

        res.status(200).json({
            success: true,
            message: "Login Successful",
            token: result.token,
            user: safeUser(result.user)
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });

    }
};

// ==========================================
// EXISTING PROFILE
// ==========================================

const getProfile = async (req, res) => {
    try {

        res.status(200).json({
            success: true,
            data: safeUser(req.user)
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Unable to load profile"
        });

    }
};

// ==========================================
// EXISTING ADMIN LOGIN
// ==========================================

const adminLogin = async (req, res) => {
    try {

        const result = await authService.adminLogin(
            req.body.username,
            req.body.password
        );

        res.status(200).json({
            success: true,
            message: "Admin Login Successful",
            data: result
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });

    }
};

// ==========================================
// SEND OTP USING 2FACTOR
// ==========================================

const sendOtp = async (req, res) => {
    try {

        const mobile = String(
            req.body.mobile || ""
        ).trim();

        if (!/^[6-9]\d{9}$/.test(mobile)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid mobile number"
            });
        }

        // Prevent frequent resend requests
        const recentSession = await OtpSession.findOne({
            mobile,
            purpose: "login",
            createdAt: {
                $gte: new Date(Date.now() - 60000)
            }
        });

        if (recentSession) {
            return res.status(429).json({
                success: false,
                message: "Please wait 60 seconds before resending OTP"
            });
        }

        // Send real SMS OTP
        const result = await otpService.sendOTP(mobile);

        // Invalidate previous OTP sessions
        await OtpSession.updateMany(
            {
                mobile,
                purpose: "login",
                isUsed: false
            },
            {
                $set: {
                    isUsed: true
                }
            }
        );

        // Store session in MongoDB
        await OtpSession.create({
            mobile,
            sessionId: result.sessionId,
            purpose: "login",
            isVerified: false,
            isUsed: false,
            attempts: 0,
            expiresAt: new Date(
                Date.now() + 5 * 60 * 1000
            )
        });

        return res.status(200).json({
            success: true,
            message: "OTP Sent Successfully",
            expiresIn: 300,
            resendAfter: 60
        });

    } catch (error) {

        return res.status(400).json({
            success: false,
            message: "Unable to send OTP. Please try again."
        });

    }
};

// ==========================================
// VERIFY OTP USING 2FACTOR
// ==========================================

const verifyOtp = async (req, res) => {
    try {

        const mobile = String(
            req.body.mobile || ""
        ).trim();

        const otp = String(
            req.body.otp || ""
        ).trim();

        if (!/^[6-9]\d{9}$/.test(mobile)) {
            return res.status(400).json({
                success: false,
                message: "Invalid mobile number"
            });
        }

        if (!/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid 6-digit OTP"
            });
        }

        // Find latest active OTP session
        // Increment attempts atomically

        const session = await OtpSession.findOneAndUpdate(
            {
                mobile,
                purpose: "login",
                isUsed: false,
                isVerified: false,
                attempts: { $lt: 5 },
                expiresAt: { $gt: new Date() }
            },
            {
                $inc: {
                    attempts: 1
                }
            },
            {
                new: true,
                sort: {
                    createdAt: -1
                }
            }
        );

        if (!session) {
            return res.status(400).json({
                success: false,
                message: "OTP expired or maximum attempts reached. Request a new OTP."
            });
        }

        // Verify with 2Factor
        await otpService.verifyOTP(
            session.sessionId,
            otp
        );

        // Consume OTP session only once
        const verifiedSession =
            await OtpSession.findOneAndUpdate(
                {
                    _id: session._id,
                    isUsed: false,
                    isVerified: false,
                    expiresAt: { $gt: new Date() }
                },
                {
                    $set: {
                        isVerified: true,
                        isUsed: true,
                        verifiedAt: new Date()
                    }
                },
                {
                    new: true
                }
            );

        if (!verifiedSession) {
            return res.status(400).json({
                success: false,
                message: "OTP already used or expired"
            });
        }

        // Find existing user
        let user = await User.findOne({
            mobile
        });

        // Protect inactive and admin accounts
        if (
            user &&
            (!user.isActive || user.role === "admin")
        ) {
            return res.status(403).json({
                success: false,
                message: "Mobile OTP login is unavailable for this account"
            });
        }

        // Create account for new mobile user
        if (!user) {

            user = await User.create({
                mobile,
                fullName: "",
                role: "user",
                isSeller: false,
                isActive: true,
                isOnboardingCompleted: false,
                isMobileVerified: true,
                mobileVerifiedAt: new Date()
            });

        } else {

            // Update existing user's mobile verification
            user.isMobileVerified = true;
            user.mobileVerifiedAt = new Date();

            await user.save();

        }

        // Generate JWT
        const token = jwt.sign(
            {
                id: user._id
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );

        return res.status(200).json({
            success: true,
            message: "OTP Verified Successfully",
            token,
            user: safeUser(user)
        });

    } catch (error) {

        return res.status(400).json({
            success: false,
            message: "OTP verification failed. Please try again."
        });

    }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
    register,
    login,
    getProfile,
    adminLogin,
    sendOtp,
    verifyOtp
};