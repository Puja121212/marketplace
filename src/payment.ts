import { Router } from "express";
import Razorpay from "razorpay";                           // Razorpay library
import { createHmac, timingSafeEqual } from "crypto";      // signature check
import { z } from "zod";
import { prisma, requireRole } from "./auth";

const keyId = process.env.RAZORPAY_KEY_ID!;                // .env se keys
const keySecret = process.env.RAZORPAY_KEY_SECRET!;
const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
export const payments = Router();

payments.post("/payments/create", requireRole("CUSTOMER"), async (req, res) => { // payment shuru
  try {
    const order = await prisma.order.findFirst({           // apna unpaid order
      where: { id: String(req.body.orderId), customerId: res.locals.user.id, paymentStatus: "PENDING" },
    });
    if (!order) { res.status(404).json({ error: "Order not found" }); return; }
    let ref = order.paymentRef;
    if (!ref) {                                            // pehli baar Razorpay order banao
      const rp = await razorpay.orders.create({ amount: order.totalPaise, currency: "INR", receipt: order.id });
      ref = rp.id;
      await prisma.order.update({ where: { id: order.id }, data: { paymentRef: ref } });
    }
    res.json({ keyId, razorpayOrderId: ref });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Payment could not start" });
  }
});

payments.post("/payments/verify", requireRole("CUSTOMER"), async (req, res) => { // payment asli hai?
  const input = z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() }).safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const d = input.data;
  const expected = Buffer.from(createHmac("sha256", keySecret).update(`${d.razorpay_order_id}|${d.razorpay_payment_id}`).digest("hex")); // hum khud signature banate hain
  const got = Buffer.from(d.razorpay_signature);
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) { res.status(400).json({ error: "Bad signature" }); return; }
  try {
    const result = await prisma.order.updateMany({
      where: { paymentRef: d.razorpay_order_id, customerId: res.locals.user.id },
      data: { paymentStatus: "PAID" },
    });
    if (result.count === 0) { res.status(404).json({ error: "Order not found" }); return; }
    res.json({ message: "Payment verified" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});