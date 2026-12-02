const BASE_URL = "https://2factor.in/API/V1";

const getApiKey = () => {

    const apiKey = process.env.TWO_FACTOR_API_KEY;

    if (!apiKey) {
        throw new Error("2Factor API key is missing");
    }

    return apiKey.trim();
};

// ==========================================
// SEND SMS OTP
// ==========================================

const sendOTP = async (mobile) => {

    mobile = String(mobile || "").trim();

    if (!/^[6-9]\d{9}$/.test(mobile)) {
        throw new Error("Invalid mobile number");
    }

    const apiKey = getApiKey();

    const templateName =
        process.env.TWO_FACTOR_OTP_TEMPLATE?.trim();

    if (!templateName) {
        throw new Error("2Factor OTP template is missing");
    }

    // INDIA COUNTRY CODE
    const phoneNumber = `91${mobile}`;

    // SMS OTP WITH APPROVED TEMPLATE
    const url =
        `${BASE_URL}/${apiKey}/SMS/${phoneNumber}/AUTOGEN/${encodeURIComponent(templateName)}`;

    // SAFE DEBUG LOGS
    console.log("OTP CHANNEL: SMS");
    console.log("OTP TEMPLATE:", templateName);
    console.log("MOBILE ENDING:", mobile.slice(-4));

    const response = await fetch(url, {
        signal: AbortSignal.timeout(15000)
    });

    const data = await response.json();

    console.log("2FACTOR HTTP STATUS:", response.status);
    console.log("2FACTOR REQUEST STATUS:", data.Status);

    if (
        !response.ok ||
        data.Status !== "Success" ||
        !data.Details
    ) {
        throw new Error("Unable to send SMS OTP");
    }

    return {
        success: true,
        sessionId: data.Details
    };
};

// ==========================================
// VERIFY SMS OTP
// ==========================================

const verifyOTP = async (sessionId, otp) => {

    if (
        typeof sessionId !== "string" ||
        !sessionId ||
        !/^\d{6}$/.test(otp)
    ) {
        throw new Error("Invalid OTP verification details");
    }

    const apiKey = getApiKey();

    const url =
        `${BASE_URL}/${apiKey}/SMS/VERIFY/` +
        `${encodeURIComponent(sessionId)}/${otp}`;

    const response = await fetch(url, {
        signal: AbortSignal.timeout(15000)
    });

    const data = await response.json();

    if (
        !response.ok ||
        data.Status !== "Success" ||
        data.Details !== "OTP Matched"
    ) {
        throw new Error("Invalid or expired OTP");
    }

    return {
        success: true,
        message: "OTP verified successfully"
    };
};

// ==========================================
// EXPORT SERVICES
// ==========================================

module.exports = {
    sendOTP,
    verifyOTP
};