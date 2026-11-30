const { OAuth2Client } = require("google-auth-library");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID
);

// ==========================================
// VERIFY GOOGLE ID TOKEN
// ==========================================

const verifyGoogleToken = async (idToken) => {

    if (typeof idToken !== "string" || !idToken.trim()) {
        throw new Error("Google ID token is required");
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
        throw new Error("Google authentication is not configured");
    }

    const ticket = await client.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();

    if (
        !payload ||
        !payload.sub ||
        !payload.email ||
        payload.email_verified !== true
    ) {
        throw new Error("Google account verification failed");
    }

    return {
        googleId: payload.sub,
        email: payload.email.toLowerCase(),
        fullName: payload.name || "",
        profileImage: payload.picture || ""
    };

};


// ==========================================
// DIRECT GOOGLE LOGIN AND REGISTRATION
// ==========================================

const loginWithGoogle = async (idToken) => {

    const googleUser = await verifyGoogleToken(idToken);

    let user = await User.findOne({
        googleId: googleUser.googleId
    });

    let isNewUser = false;

    // FIRST TIME GOOGLE USER

    if (!user) {

        const existingEmailUser = await User.findOne({
            email: googleUser.email
        });

        if (existingEmailUser) {
            throw new Error(
                "Email already registered. Please use your existing login method."
            );
        }

        try {

            user = await User.create({

                googleId: googleUser.googleId,

                email: googleUser.email,

                fullName: googleUser.fullName,

                profileImage: googleUser.profileImage,

                googleLinkedAt: new Date(),

                role: "user",

                isSeller: false,

                sellerStatus: "user",

                isActive: true,

                isOnboardingCompleted: false,

                usertypeid: 1

            });

            isNewUser = true;

        } catch (error) {

            if (error.code !== 11000) {
                throw error;
            }

            user = await User.findOne({
                googleId: googleUser.googleId
            });

            if (!user) {
                throw error;
            }

        }

    }

    // CHECK ACCOUNT STATUS

    if (!user.isActive) {
        throw new Error("Your account is inactive");
    }

    if (user.role !== "user") {
        throw new Error("Invalid login method");
    }

    // GENERATE JWT

    const token = jwt.sign(
        {
            id: user._id
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "7d"
        }
    );

    // REMOVE PASSWORD

    const safeUser = user.toObject();

    delete safeUser.password;

    return {
        isNewUser,
        token,
        user: safeUser
    };

};

module.exports = {
    verifyGoogleToken,
    loginWithGoogle
};