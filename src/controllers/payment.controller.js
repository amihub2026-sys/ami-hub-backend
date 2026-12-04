const razorpay = require("../services/razorpay.service");
const crypto = require("crypto");
const mongoose = require("mongoose");

const Post = require("../models/post.model");
const PaymentOrder = require("../models/paymentOrder.model");
const UserSubscription = require("../models/userSubscription.model");
const SubscriptionPlan = require("../models/subscriptionPlan.model");
const BoostPlan = require("../models/boostPlan.model");


// ==========================================
// CREATE RAZORPAY ORDER
// ==========================================

exports.createOrder = async (req, res) => {
  try {

    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    const {
      planId,
      planType = "boost",
      postId
    } = req.body;

    let boostPostId = null;


    // ======================================
    // VALIDATE PLAN ID
    // ======================================

    if (
      !planId ||
      typeof planId !== "string" ||
      !planId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Plan ID is required"
      });
    }


    // ======================================
    // VALIDATE PLAN TYPE
    // ======================================

    if (!["subscription", "boost"].includes(planType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan type"
      });
    }


    // ======================================
    // VALIDATE FEATURED POST OWNERSHIP
    // ======================================

    if (planType === "boost") {

      if (
        !postId ||
        !mongoose.isValidObjectId(postId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid post ID is required"
        });
      }

      const post = await Post.findOne({
        _id: postId,
        sellerId: userId
      });

      if (!post) {
        return res.status(403).json({
          success: false,
          message: "Post not found or access denied"
        });
      }

      boostPostId = post._id;

    }


    // ======================================
    // SELECT CORRECT PLAN MODEL
    // ======================================

    const selectedPlanId = planId.trim();

    const Model =
      planType === "subscription"
        ? SubscriptionPlan
        : BoostPlan;

    const customIdField =
      planType === "subscription"
        ? "planId"
        : "boostPlanId";


    // SUPPORT MONGODB ID AND CUSTOM PLAN ID

    const query = mongoose.isValidObjectId(selectedPlanId)
      ? {
          $or: [
            { _id: selectedPlanId },
            { [customIdField]: selectedPlanId }
          ]
        }
      : {
          [customIdField]: selectedPlanId
        };


    // ======================================
    // FIND ACTIVE PLAN
    // ======================================

    const plan = await Model.findOne({
      ...query,
      isActive: true
    }).lean();

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: `Active ${planType} plan not found`
      });
    }


    // ======================================
    // CALCULATE AMOUNT FROM DATABASE
    // ======================================

    const amount = Math.round(
      Number(plan.price) * 100
    );

    if (
      !Number.isSafeInteger(amount) ||
      amount < 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid paid plan price"
      });
    }


    // ======================================
    // SAVE ORIGINAL PLAN DETAILS
    // ======================================

    const planSnapshot = {

      planName:
        plan.planName || plan.boostName,

      price:
        Number(plan.price),

      duration:
        Number(
          plan.duration ??
          plan.durationDays ??
          1
        ),

      postLimit:
        Number(plan.postLimit ?? 0),

      adLimit:
        Number(plan.adLimit ?? 0)

    };


    // VALIDATE PLAN CONFIGURATION

    if (
      !Number.isInteger(planSnapshot.duration) ||
      planSnapshot.duration < 1 ||

      !Number.isInteger(planSnapshot.postLimit) ||
      planSnapshot.postLimit < 0 ||

      !Number.isInteger(planSnapshot.adLimit) ||
      planSnapshot.adLimit < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan configuration"
      });
    }


    if (
      planType === "subscription" &&
      planSnapshot.postLimit < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Selected plan has no posting allowance"
      });
    }


    // ======================================
    // RAZORPAY ORDER NOTES
    // ======================================

    const notes = {
      userId: String(userId),
      planId: String(plan._id),
      planType
    };

    if (boostPostId) {
      notes.postId = String(boostPostId);
    }


    // ======================================
    // CREATE RAZORPAY ORDER
    // ======================================

    const order = await razorpay.orders.create({

      amount,

      currency: "INR",

      receipt:
        "ami_" + crypto.randomBytes(12).toString("hex"),

      notes

    });


    if (
      !order?.id ||
      order.amount !== amount ||
      order.currency !== "INR"
    ) {
      throw new Error(
        "Invalid Razorpay order response"
      );
    }


    console.log("\n========== PAYMENT ORDER ==========");

    console.log(
      "DATABASE:",
      mongoose.connection.name
    );

    console.log(
      "USER ID:",
      String(userId)
    );

    console.log(
      "PLAN TYPE:",
      planType
    );

    console.log(
      "PLAN ID:",
      String(plan._id)
    );

    console.log(
      "POST ID:",
      boostPostId ? String(boostPostId) : "Not required"
    );

    console.log(
      "PLAN PRICE:",
      amount / 100
    );

    console.log(
      "RAZORPAY ORDER:",
      order.id
    );


    // ======================================
    // STORE PAYMENT ORDER IN MONGODB
    // ======================================

    const savedOrder = await PaymentOrder.create({

      userId,

      planId: plan._id,

      planType,

      postId: boostPostId,

      amount,

      currency: "INR",

      razorpayOrderId: order.id,

      status: "created",

      planSnapshot

    });


    console.log(
      "PAYMENT ORDER SAVED:",
      savedOrder.razorpayOrderId
    );

    console.log(
      "MONGODB DOCUMENT ID:",
      String(savedOrder._id)
    );

    console.log(
      "COLLECTION:",
      PaymentOrder.collection.name
    );

    console.log("===================================\n");


    // RETURN ORDER AFTER DATABASE SAVE

    return res.status(200).json({
      success: true,
      order
    });


  } catch (error) {

    console.error(
      "\n========== CREATE ORDER ERROR =========="
    );

    console.error(
      "STATUS CODE:",
      error?.statusCode
    );

    console.error(
      "ERROR CODE:",
      error?.error?.code
    );

    console.error(
      "DESCRIPTION:",
      error?.error?.description
    );

    console.error(
      "REASON:",
      error?.error?.reason
    );

    console.error(
      "MESSAGE:",
      error?.message
    );

    console.error(
      "========================================\n"
    );

    return res.status(500).json({
      success: false,
      message: "Unable to create Razorpay order"
    });

  }

};




// ==========================================
// VERIFY RAZORPAY PAYMENT
// ==========================================

exports.verifyPayment = async (req, res) => {

  let session;

  try {


    // ======================================
    // CHECK AUTHENTICATION
    // ======================================

    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }


    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;


    // ======================================
    // VALIDATE PAYMENT DETAILS
    // ======================================

    if (
      typeof razorpay_order_id !== "string" ||
      !razorpay_order_id ||

      typeof razorpay_payment_id !== "string" ||
      !razorpay_payment_id ||

      typeof razorpay_signature !== "string" ||

      !/^[a-f0-9]{64}$/i.test(razorpay_signature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment details"
      });
    }


    console.log("\n========== PAYMENT VERIFY ==========");

    console.log(
      "DATABASE:",
      mongoose.connection.name
    );

    console.log(
      "USER ID:",
      String(userId)
    );

    console.log(
      "ORDER ID:",
      razorpay_order_id
    );

    console.log(
      "PAYMENT ID:",
      razorpay_payment_id
    );


    // ======================================
    // FIND ORIGINAL PAYMENT ORDER
    // ======================================

    const paymentOrder = await PaymentOrder.findOne({

      razorpayOrderId: razorpay_order_id,

      userId

    });


    if (!paymentOrder) {

      console.error(
        "ORIGINAL PAYMENT ORDER NOT FOUND"
      );

      return res.status(404).json({
        success: false,
        message:
          "Original payment order not found. Contact support. Do not pay again."
      });

    }


    console.log(
      "ORIGINAL PAYMENT ORDER FOUND"
    );


    // ======================================
    // GET PLAN TYPE FROM STORED ORDER
    // ======================================

    const planType = paymentOrder.planType;

    const postId = paymentOrder.postId;


    if (!["subscription", "boost"].includes(planType)) {
      return res.status(409).json({
        success: false,
        message: "Invalid stored payment plan type"
      });
    }


    console.log(
      "STORED PLAN TYPE:",
      planType
    );

    console.log(
      "STORED POST ID:",
      postId ? String(postId) : "Not required"
    );


    // ======================================
    // VERIFY RAZORPAY SIGNATURE
    // ======================================

    const expectedSignature = crypto

      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET?.trim()
      )

      .update(
        paymentOrder.razorpayOrderId +
        "|" +
        razorpay_payment_id
      )

      .digest("hex");


    const signatureValid = crypto.timingSafeEqual(

      Buffer.from(expectedSignature, "hex"),

      Buffer.from(razorpay_signature, "hex")

    );


    if (!signatureValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature"
      });
    }


    console.log(
      "PAYMENT SIGNATURE VERIFIED"
    );


    // ======================================
    // FETCH ACTUAL RAZORPAY PAYMENT
    // ======================================

    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );


    if (

      !payment ||

      payment.id !== razorpay_payment_id ||

      payment.order_id !==
        paymentOrder.razorpayOrderId ||

      payment.amount !==
        paymentOrder.amount ||

      payment.currency !==
        paymentOrder.currency

    ) {
      return res.status(409).json({
        success: false,
        message: "Payment details do not match"
      });
    }


    // ======================================
    // CHECK PAYMENT CAPTURE STATUS
    // ======================================

    if (payment.status !== "captured") {

      return res.status(409).json({
        success: false,
        message:
          "Payment is not captured yet. Do not pay again."
      });

    }


    // ======================================
    // CHECK REFUNDED PAYMENT
    // ======================================

    if (
      Number(payment.amount_refunded || 0) > 0
    ) {

      return res.status(409).json({
        success: false,
        message: "This payment has been refunded"
      });

    }


    console.log(
      "RAZORPAY PAYMENT STATUS:",
      payment.status
    );

    console.log(
      "CAPTURED AMOUNT:",
      payment.amount / 100
    );


    // ======================================
    // START MONGODB TRANSACTION
    // ======================================

    session = await mongoose.startSession();

    let subscription = null;

    let alreadyActivated = false;


    await session.withTransaction(async () => {


      subscription = null;

      alreadyActivated = false;


      // ====================================
      // GET ORIGINAL ORDER AGAIN
      // ====================================

      const order = await PaymentOrder.findOne({

        _id: paymentOrder._id,

        userId

      }).session(session);


      if (!order) {
        throw new Error(
          "Payment order not found"
        );
      }


      // ====================================
      // CHECK PAYMENT ID MISMATCH
      // ====================================

      if (

        order.razorpayPaymentId &&

        order.razorpayPaymentId !==
          razorpay_payment_id

      ) {

        throw new Error(
          "Order already linked to another payment"
        );

      }


      // ====================================
      // PREVENT DUPLICATE PAYMENT USAGE
      // ====================================

      const duplicateOrder = await PaymentOrder.findOne({

        razorpayPaymentId:
          razorpay_payment_id,

        _id: {
          $ne: order._id
        }

      }).session(session);


      if (duplicateOrder) {

        throw new Error(
          "Payment already used"
        );

      }


      // ====================================
      // HANDLE ALREADY ACTIVATED PAYMENT
      // ====================================

      if (order.activatedAt) {


        if (order.planType === "subscription") {

          subscription = await UserSubscription.findOne({

            userId,

            razorpayOrderId:
              order.razorpayOrderId,

            razorpayPaymentId:
              razorpay_payment_id

          }).session(session);


          if (!subscription) {

            throw new Error(
              "Activated subscription record not found"
            );

          }

        }


        alreadyActivated = true;

        return;

      }


      // ====================================
      // FEATURED BOOST PAYMENT VERIFICATION
      // ====================================

      if (order.planType === "boost") {


        // USE POST ID FROM STORED PAYMENT ORDER

        if (
          !order.postId ||
          !mongoose.isValidObjectId(order.postId)
        ) {

          throw new Error(
            "Stored boost post ID is missing"
          );

        }


        // CHECK ORIGINAL POST OWNERSHIP

        const post = await Post.findOne({

          _id: order.postId,

          sellerId: userId

        }).session(session);


        if (!post) {

          throw new Error(
            "Boost post not found or access denied"
          );

        }


        console.log(
          "BOOST POST VERIFIED:",
          String(post._id)
        );


        // DO NOT ACTIVATE FEATURED POST HERE.
        // boostPlan.controller.js handles activation
        // and prevents duplicate boost consumption.


      }


      // ====================================
      // ACTIVATE PAID SUBSCRIPTION
      // ====================================

      if (order.planType === "subscription") {


        const existing = await UserSubscription.findOne({

          razorpayPaymentId:
            razorpay_payment_id

        }).session(session);


        if (existing) {


          if (

            String(existing.userId) !==
              String(userId) ||

            existing.razorpayOrderId !==
              order.razorpayOrderId ||

            String(existing.planId) !==
              String(order.planId)

          ) {

            throw new Error(
              "Payment already used by another purchase"
            );

          }


          subscription = existing;

          alreadyActivated = true;


        } else {


          const snapshot =
            order.planSnapshot;


          const duration =
            Number(snapshot?.duration);


          const postLimit =
            Number(snapshot?.postLimit);


          const adLimit =
            Number(snapshot?.adLimit);


          // VALIDATE SAVED SUBSCRIPTION PLAN

          if (

            !Number.isInteger(duration) ||
            duration < 1 ||

            !Number.isInteger(postLimit) ||
            postLimit < 1 ||

            !Number.isInteger(adLimit) ||
            adLimit < 0

          ) {

            throw new Error(
              "Invalid saved plan configuration"
            );

          }


          // ==================================
          // CALCULATE SUBSCRIPTION DATES
          // ==================================

          const startDate = new Date();

          const expiryDate = new Date(startDate);


          expiryDate.setUTCDate(

            expiryDate.getUTCDate() +
            duration

          );


          // ==================================
          // EXPIRE PREVIOUS SUBSCRIPTION
          // ==================================

          await UserSubscription.updateMany(

            {
              userId,
              status: "active"
            },

            {
              $set: {
                status: "expired"
              }
            },

            {
              session
            }

          );


          // ==================================
          // CREATE NEW PAID SUBSCRIPTION
          // ==================================

          const created = await UserSubscription.create(

            [
              {

                userId,

                planId:
                  order.planId,

                amountPaid:
                  order.amount / 100,

                currency:
                  order.currency,

                razorpayOrderId:
                  order.razorpayOrderId,

                razorpayPaymentId:
                  razorpay_payment_id,

                razorpaySignature:
                  razorpay_signature,

                paymentStatus:
                  "paid",

                startDate,

                expiryDate,

                remainingPosts:
                  postLimit,

                remainingAds:
                  adLimit,

                status:
                  "active"

              }
            ],

            {
              session
            }

          );


          subscription = created[0];


        }


        // MARK SUBSCRIPTION AS ACTIVATED

        order.activatedAt = new Date();


      }


      // ====================================
      // UPDATE PAYMENT ORDER STATUS
      // ====================================

      order.status = "paid";

      order.razorpayPaymentId =
        razorpay_payment_id;


      await order.save({

        session

      });


    });


    // ======================================
    // PAYMENT VERIFICATION SUCCESS
    // ======================================

    console.log(
      "PAYMENT VERIFIED:",
      razorpay_payment_id
    );


    if (subscription) {


      console.log(
        "PAID SUBSCRIPTION ACTIVATED:",
        String(subscription._id)
      );

      console.log(
        "REMAINING POSTS:",
        subscription.remainingPosts
      );

      console.log(
        "EXPIRY DATE:",
        subscription.expiryDate
      );


    }


    if (planType === "boost") {

      console.log(
        "BOOST PAYMENT VERIFIED:",
        razorpay_payment_id
      );

      console.log(
        "BOOST READY FOR ACTIVATION"
      );

    }


    console.log(
      "====================================\n"
    );


    // ======================================
    // RETURN SUCCESS RESPONSE
    // ======================================

    return res.status(200).json({

      success: true,

      message: alreadyActivated

        ? "Payment already processed"

        : "Payment verified successfully",

      planType,

      postId:
        paymentOrder.postId || null,

      subscriptionActivated:

        planType === "subscription" &&

        !!subscription,

      boostPaymentVerified:

        planType === "boost",

      data: subscription

    });


  } catch (error) {


    console.error(

      "\n========== VERIFY PAYMENT ERROR =========="

    );


    console.error(
      "STATUS CODE:",
      error?.statusCode
    );

    console.error(
      "ERROR CODE:",
      error?.error?.code
    );

    console.error(
      "DESCRIPTION:",
      error?.error?.description
    );

    console.error(
      "MESSAGE:",
      error?.message
    );

    console.error(
      "STACK:",
      error?.stack
    );

    console.error(
      "=========================================\n"
    );


    return res.status(500).json({

      success: false,

      message:
        "Unable to complete payment verification. Do not pay again."

    });


  } finally {


    if (session) {

      await session.endSession();

    }


  }

};




// ==========================================
// LEGACY SAVE POST ENDPOINT
// ==========================================

exports.savePost = async (req, res) => {


  return res.status(403).json({

    success: false,

    message:
      "Use the authorized post creation endpoint"

  });


};