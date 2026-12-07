import { Router } from "express";
import { z } from "zod";
import { prisma, requireRole } from "./auth";

export const coupons = Router();

coupons.post("/admin/coupons", requireRole("ADMIN"), async (req, res) => {
  const input = z.object({
    code: z.string().trim().toUpperCase().min(3).max(20),   // code hamesha capital
    percentOff: z.number().int().min(1).max(90),
    expiresAt: z.coerce.date(),                             // text ko date banao
  }).safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Invalid input" }); return; }
  try {
    res.status(201).json(await prisma.coupon.create({ data: input.data }));
  } catch (e: any) {
    if (e.code === "P2002") { res.status(409).json({ error: "Code already exists" }); return; }
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});