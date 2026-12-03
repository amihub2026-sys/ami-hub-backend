const Razorpay = require("razorpay");

const keyId = process.env.RAZORPAY_KEY_ID?.trim();
const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

console.log("\n========== RAZORPAY CONFIG ==========");

console.log("KEY ID:", keyId ? "FOUND" : "MISSING");

console.log("KEY SECRET:", keySecret ? "FOUND" : "MISSING");

console.log(
  "MODE:",
  keyId?.startsWith("rzp_test_")
    ? "TEST MODE"
    : keyId?.startsWith("rzp_live_")
      ? "LIVE MODE"
      : "INVALID KEY"
);

console.log("KEY ID LENGTH:", keyId?.length || 0);

console.log("SECRET LENGTH:", keySecret?.length || 0);

console.log("=====================================\n");

if (!keyId || !keySecret) {
  throw new Error("Razorpay credentials are missing");
}

const razorpay = new Razorpay({
  key_id: keyId,
  key_secret: keySecret
});

module.exports = razorpay;