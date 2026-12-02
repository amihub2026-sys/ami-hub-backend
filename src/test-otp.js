require("dotenv").config();

const testOTP = async () => {
  const apiKey = process.env.TWO_FACTOR_API_KEY;
  const mobile = "8610895625";

  try {
    const response = await fetch(
      `https://2factor.in/API/V1/${apiKey}/SMS/${mobile}/AUTOGEN`
    );

    const data = await response.json();
    console.log(data);
  } catch (error) {
    console.log("OTP request failed");
  }
};

testOTP();