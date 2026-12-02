const mongoose = require("mongoose");

const otpSessionSchema = new mongoose.Schema(
    {
        mobile: {
            type: String,
            required: true,
            trim: true
        },

        sessionId: {
            type: String,
            required: true,
            unique: true
        },

        purpose: {
            type: String,
            enum: [
                "register",
                "login",
                "reset-password",
                "verify-mobile"
            ],
            required: true
        },

        isVerified: {
            type: Boolean,
            default: false
        },

        isUsed: {
            type: Boolean,
            default: false
        },

        attempts: {
            type: Number,
            default: 0
        },

        verifiedAt: {
            type: Date,
            default: null
        },

        expiresAt: {
            type: Date,
            required: true
        }
    },
    {
        timestamps: true
    }
);

otpSessionSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
);

otpSessionSchema.index({
    mobile: 1,
    purpose: 1,
    createdAt: -1
});

module.exports = mongoose.model(
    "OtpSession",
    otpSessionSchema
);