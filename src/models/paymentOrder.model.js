const mongoose = require("mongoose");

const paymentOrderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    planId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    planType: {
      type: String,
      enum: ["subscription", "boost"],
      required: true
    },

    amount: {
      type: Number,
      required: true,
      min: 100
    },

    currency: {
      type: String,
      default: "INR"
    },

    razorpayOrderId: {
      type: String,
      required: true,
      unique: true
    },

    razorpayPaymentId: {
      type: String,
      default: null
    },

    status: {
      type: String,
      enum: ["created", "paid", "failed"],
      default: "created"
    },

    planSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },

    activatedAt: {
      type: Date,
      default: null
    },
    postId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Post",
  default: null,
  required: function () {
    return this.planType === "boost";
  }
},
  },
  {
    timestamps: true
  }
);

paymentOrderSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      razorpayPaymentId: { $type: "string" }
    }
  }
  
);

module.exports =
  mongoose.models.PaymentOrder ||
  mongoose.model("PaymentOrder", paymentOrderSchema);