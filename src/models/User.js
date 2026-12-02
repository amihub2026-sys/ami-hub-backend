const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
{
    fullName: {
        type: String,
        default: ""
    },

    // MOBILE - OPTIONAL FOR GOOGLE USERS
    mobile: {
        type: String,
        required: function () {
            return !this.googleId;
        },
        trim: true
    },

    // NEW - MOBILE OTP VERIFICATION
    isMobileVerified: {
        type: Boolean,
        default: false
    },

    mobileVerifiedAt: {
        type: Date,
        default: null
    },

    email: {
        type: String,
        sparse: true,
        trim: true,
        lowercase: true
    },

    // GOOGLE AUTHENTICATION
    googleId: {
        type: String,
        unique: true,
        sparse: true
    },

    profileImage: {
        type: String,
        default: ""
    },

    googleLinkedAt: {
        type: Date,
        default: null
    },

    username: {
        type: String,
        sparse: true,
        trim: true
    },

    password: {
        type: String,
        required: false
    },

    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user"
    },

    isSeller: {
        type: Boolean,
        default: false
    },

    sellerSince: {
        type: Date,
        default: null
    },

    sellerStatus: {
        type: String,
        enum: [
            "user",
            "seller"
        ],
        default: "user"
    },

    isActive: {
        type: Boolean,
        default: true
    },

    isOnboardingCompleted: {
        type: Boolean,
        default: false
    },

    usertypeid: {
        type: Number,
        default: 1
    }

},
{
    timestamps: true
}
);


// ==========================================
// MOBILE UNIQUE SPARSE INDEX
// ==========================================

userSchema.index(
    { mobile: 1 },
    {
        name: "mobile_unique_sparse",
        unique: true,
        sparse: true
    }
);


// ==========================================
// EXPORT USER MODEL
// ==========================================

module.exports = mongoose.model(
    "User",
    userSchema
);