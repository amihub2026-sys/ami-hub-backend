const mongoose = require("mongoose");

const BoostPlan = require("../models/boostPlan.model");
const Post = require("../models/post.model");
const UserBoostPlan = require("../models/userBoostPlan.model");
const PaymentOrder = require("../models/paymentOrder.model");

const razorpay = require("../services/razorpay.service");


// ==========================================
// CREATE BOOST PLAN
// ==========================================

exports.createBoostPlan = async (req, res) => {
  try {

    if (req.user?.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin access required"
      });
    }

    const {
      boostName,
      price,
      durationDays
    } = req.body;

    const plan = await BoostPlan.create({
      boostPlanId: "BOOST-" + Date.now(),
      boostName,
      price,
      durationDays
    });

    return res.status(201).json({
      success: true,
      data: plan
    });

  } catch (err) {

    console.error("CREATE BOOST ERROR:", err.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create boost plan"
    });

  }
};


// ==========================================
// GET ALL BOOST PLANS
// ==========================================

exports.getBoostPlans = async (req, res) => {
  try {

    const filter =
      req.user?.role === "admin"
        ? {}
        : { isActive: true };

    const plans = await BoostPlan.find(filter)
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: plans
    });

  } catch (err) {

    return res.status(500).json({
      success: false,
      message: "Unable to load boost plans"
    });

  }
};


// ==========================================
// GET USER BOOST PURCHASES
// ==========================================

exports.getUserBoostPlans = async (req, res) => {
  try {

    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    const filter =
      req.user?.role === "admin"
        ? {}
        : { userId };

    const plans = await UserBoostPlan.find(filter)
      .populate("userId", "fullName mobile email")
      .populate("postId", "title listingType")
      .populate(
        "boostPlanId",
        "boostName price durationDays"
      )
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: plans
    });

  } catch (err) {

    console.error(
      "GET USER BOOST PLANS ERROR:",
      err.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load boost purchases"
    });

  }
};


// ==========================================
// PURCHASE AND ACTIVATE BOOST PLAN
// ==========================================

exports.purchaseBoostPlan = async (req, res) => {

  let session;

  try {

    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    const {
      postId,
      razorpay_order_id,
      razorpay_payment_id
    } = req.body;

    // VALIDATE POST ID

    if (
      !postId ||
      !mongoose.isValidObjectId(postId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid post ID is required"
      });
    }

    // VALIDATE PAYMENT DETAILS

    if (
      typeof razorpay_order_id !== "string" ||
      !razorpay_order_id ||
      typeof razorpay_payment_id !== "string" ||
      !razorpay_payment_id
    ) {
      return res.status(400).json({
        success: false,
        message: "Verified payment details are required"
      });
    }

    // FIND VERIFIED PAYMENT ORDER

    const paymentOrder = await PaymentOrder.findOne({
      userId,
      postId,
      planType: "boost",
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      status: "paid"
    });

    if (!paymentOrder) {
      return res.status(403).json({
        success: false,
        message: "Verified boost payment not found"
      });
    }

    // CHECK ACTUAL RAZORPAY PAYMENT

    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      !payment ||
      payment.id !== razorpay_payment_id ||
      payment.order_id !== paymentOrder.razorpayOrderId ||
      payment.status !== "captured" ||
      payment.amount !== paymentOrder.amount ||
      payment.currency !== paymentOrder.currency ||
      Number(payment.amount_refunded || 0) > 0
    ) {
      return res.status(409).json({
        success: false,
        message: "Payment validation failed"
      });
    }

    // START MONGODB TRANSACTION

    session = await mongoose.startSession();

    let updatedPost = null;
    let alreadyActivated = false;

    await session.withTransaction(async () => {

      updatedPost = null;
      alreadyActivated = false;

      // CHECK PAYMENT AGAIN INSIDE TRANSACTION

      const order = await PaymentOrder.findOne({
        _id: paymentOrder._id,
        userId,
        postId,
        planType: "boost",
        status: "paid",
        razorpayPaymentId: razorpay_payment_id
      }).session(session);

      if (!order) {
        throw new Error("Verified payment not found");
      }

      // CHECK POST OWNERSHIP

      const post = await Post.findOne({
        _id: postId,
        sellerId: userId
      }).session(session);

      if (!post) {
        throw new Error("Post not found or access denied");
      }

      // PREVENT DUPLICATE BOOST ACTIVATION

      if (order.activatedAt) {

        alreadyActivated = true;
        updatedPost = post;

        return;
      }

      // USE ORIGINAL PURCHASED PLAN DETAILS

      const durationDays = Number(
        order.planSnapshot?.duration
      );

      const boostName =
        order.planSnapshot?.planName;

      if (
        !Number.isInteger(durationDays) ||
        durationDays < 1 ||
        !boostName
      ) {
        throw new Error("Invalid boost plan configuration");
      }

      const startDate = new Date();

      const endDate = new Date(startDate);

      endDate.setUTCDate(
        endDate.getUTCDate() + durationDays
      );

      // MARK THIS PAYMENT AS CONSUMED

      order.activatedAt = new Date();

      await order.save({ session });

      // CLOSE PREVIOUS BOOST RECORDS

      await UserBoostPlan.updateMany(
        {
          postId: post._id,
          isActive: true
        },
        {
          $set: {
            isActive: false
          }
        },
        { session }
      );

      // ACTIVATE FEATURED ADVERTISEMENT

      post.isBoosted = true;

      post.isFeatured = true;

      post.featuredPlanId = order.planId;

      post.featuredPlanName = boostName;

      post.featuredStartDate = startDate;

      post.featuredEndDate = endDate;

      await post.save({ session });

      // SAVE PURCHASE HISTORY

      await UserBoostPlan.create(
        [
          {
            userId,

            postId: post._id,

            boostPlanId: order.planId,

            amount: order.amount / 100,

            paymentStatus: "paid",

            startDate,

            endDate,

            isActive: true
          }
        ],
        { session }
      );

      updatedPost = post;

    });

    console.log(
      "BOOST PAYMENT:",
      razorpay_payment_id
    );

    console.log(
      "FEATURED POST:",
      postId
    );

    console.log(
      "BOOST ACTIVATED:",
      !alreadyActivated
    );

    return res.status(200).json({
      success: true,

      message: alreadyActivated
        ? "Boost payment already processed"
        : "Post boosted successfully",

      data: {
        post: updatedPost,
        plan: paymentOrder.planSnapshot
      }
    });

  } catch (err) {

    console.error(
      "PURCHASE BOOST ERROR:",
      err.message
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to activate featured post. Do not pay again."
    });

  } finally {

    if (session) {
      await session.endSession();
    }

  }
};


// ==========================================
// UPDATE BOOST PLAN
// ==========================================

exports.updateBoostPlan = async (req, res) => {
  try {

    if (req.user?.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin access required"
      });
    }

    const plan = await BoostPlan.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    );

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Boost plan not found"
      });
    }

    return res.json({
      success: true,
      data: plan
    });

  } catch (err) {

    return res.status(500).json({
      success: false,
      message: "Unable to update boost plan"
    });

  }
};


// ==========================================
// DELETE BOOST PLAN
// ==========================================

exports.deleteBoostPlan = async (req, res) => {
  try {

    if (req.user?.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin access required"
      });
    }

    const plan = await BoostPlan.findByIdAndDelete(
      req.params.id
    );

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Boost plan not found"
      });
    }

    return res.json({
      success: true,
      message: "Boost plan deleted"
    });

  } catch (err) {

    return res.status(500).json({
      success: false,
      message: "Unable to delete boost plan"
    });

  }
};