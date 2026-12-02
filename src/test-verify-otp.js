require("dotenv").config();

const verifyOTP = async () => {
  const apiKey = process.env.TWO_FACTOR_API_KEY;

  const sessionId = process.argv[2];
  const otp = process.argv[3];

  if (!sessionId || !otp) {
    console.log("Session ID and OTP required");
    return;
  }

  try {
    const response = await fetch(
      `https://2factor.in/API/V1/${apiKey}/SMS/VERIFY/${sessionId}/${otp}`
    );

    const data = await response.json();
    console.log(data);

  } catch (error) {
    console.log("OTP verification failed");
  }
};

verifyOTP();