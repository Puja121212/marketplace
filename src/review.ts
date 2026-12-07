import { Router } from "express";                          // routes
import { z } from "zod";                                   // input check
import { prisma, requireRole } from "./auth";

export const reviews = Router();

reviews.post("/products/:id/reviews", requireRole("CUSTOMER"), async (req, res) => {
  const input = z.object({
    rating: z.number().int().min(1).max(5),                // 1 se 5 star
    comment: z.string().trim().max(500).optional(),
  }).safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Rating must be 1-5" }); return; }
  try {
    const userId = res.locals.user.id;
    const bought = await prisma.orderItem.findFirst({      // kya isne kharida aur mil gaya?
      where: {
        productId: req.params.id,
        vendorOrder: { status: "DELIVERED", order: { customerId: userId, paymentStatus: "PAID" } },
      },
    });
    if (!bought) { res.status(403).json({ error: "Only buyers with delivered orders can review" }); return; }
    const review = await prisma.review.create({
      data: { userId, productId: req.params.id, rating: input.data.rating, comment: input.data.comment },
    });
    res.status(201).json(review);
  } catch (e: any) {
    if (e.code === "P2002") { res.status(409).json({ error: "You already reviewed this product" }); return; }
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

reviews.get("/products/:id/reviews", async (req, res) => { // reviews + average rating
  try {
    const list = await prisma.review.findMany({
      where: { productId: req.params.id },
      select: { rating: true, comment: true, user: { select: { name: true } } },
    });
    const average = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : null;
    res.json({ average, count: list.length, reviews: list });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});