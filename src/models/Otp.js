const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
    {
        mobile: {
            type: String,
            required: true,
            trim: true
        },

        googleId: {
            type: String,
            required: true
        },

        otpHash: {
            type: String,
            required: true
        },

        purpose: {
            type: String,
            enum: ["google-link"],
            default: "google-link"
        },

        attempts: {
            type: Number,
            default: 0
        },

        maxAttempts: {
            type: Number,
            default: 5
        },

        isUsed: {
            type: Boolean,
            default: false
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

// Automatically remove expired OTP records
otpSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
);

// Prevent duplicate OTP records for the same linking request
otpSchema.index(
    {
        mobile: 1,
        googleId: 1,
        purpose: 1
    },
    {
        unique: true
    }
);

module.exports = mongoose.model("Otp", otpSchema);