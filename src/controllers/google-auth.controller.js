const googleAuthService = require(
    "../services/google-auth.service"
);

const googleLogin = async (req, res) => {

    try {

        const { idToken } = req.body || {};

        if (typeof idToken !== "string" || !idToken.trim()) {

            return res.status(400).json({
                success: false,
                message: "Google ID token is required"
            });

        }

        const result =
            await googleAuthService.loginWithGoogle(idToken);

        return res.status(200).json({

            success: true,

            message: result.isNewUser
                ? "Google Registration Successful"
                : "Google Login Successful",

            isNewUser: result.isNewUser,

            token: result.token,

            user: result.user

        });

    } catch (error) {

        if (
            error.message ===
            "Email already registered. Please use your existing login method."
        ) {
            return res.status(409).json({
                success: false,
                message: error.message
            });
        }

        if (
            error.message === "Your account is inactive" ||
            error.message === "Invalid login method"
        ) {
            return res.status(403).json({
                success: false,
                message: error.message
            });
        }

        console.error(
            "Google login error:",
            error.code || error.name
        );

        return res.status(401).json({
            success: false,
            message: "Google authentication failed"
        });

    }

};

module.exports = {
    googleLogin
};