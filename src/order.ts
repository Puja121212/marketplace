import { Router } from "express";                          // routes
import { z } from "zod";                                   // input check
import { prisma, redis, requireRole } from "./auth";
import { getCart } from "./cart";                          // cart padhne wala function

export const orders = Router();

orders.post("/orders", requireRole("CUSTOMER"), async (req, res) => { // checkout
  const input = z.object({
    address: z.string().trim().min(10),
    couponCode: z.string().trim().toUpperCase().optional(),   // optional coupon
  }).safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Enter full address" }); return; }
  try {
    const userId = res.locals.user.id;
    const { items } = await getCart(userId);
    if (items.length === 0) { res.status(400).json({ error: "Cart is empty" }); return; }

    const coupon = input.data.couponCode                       // coupon sahi aur expire nahi hua?
      ? await prisma.coupon.findFirst({ where: { code: input.data.couponCode, expiresAt: { gt: new Date() } } })
      : null;
    if (input.data.couponCode && !coupon) { res.status(400).json({ error: "Invalid or expired coupon" }); return; }
    const pct = coupon?.percentOff ?? 0;                       // discount percent

    const order = await prisma.$transaction(async (tx) => { // sab ho ya kuch nahi
      const groups = new Map<string, { bps: number; lines: { productId: string; quantity: number; unitPricePaise: number }[] }>();
      for (const item of items) {
        const stock = await tx.product.updateMany({        // stock tabhi ghatao jab kaafi ho
          where: { id: item.productId, isActive: true, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (stock.count === 0) throw new Error("NO_STOCK"); // transaction cancel
        const p = await tx.product.findUniqueOrThrow({ where: { id: item.productId }, include: { vendor: true } });
        const group = groups.get(p.vendorId) ?? { bps: p.vendor.commissionBps, lines: [] }; // shop ke hisaab se group
        group.lines.push({ productId: p.id, quantity: item.quantity, unitPricePaise: p.pricePaise });
        groups.set(p.vendorId, group);
      }
      const parts = [...groups].map(([vendorId, g]) => {
        const gross = g.lines.reduce((s, l) => s + l.unitPricePaise * l.quantity, 0);   // discount se pehle
        const subtotalPaise = gross - Math.round((gross * pct) / 100);                  // discount ke baad
        const commissionPaise = Math.round((subtotalPaise * g.bps) / 10000);            // 1000 bps = 10%
        return { vendorId, subtotalPaise, commissionPaise, gross, items: { create: g.lines } };
      });
      return tx.order.create({
        data: {
          customerId: userId,
          address: input.data.address,
          totalPaise: parts.reduce((s, v) => s + v.subtotalPaise, 0),
          discountPaise: parts.reduce((s, v) => s + (v.gross - v.subtotalPaise), 0),
          couponId: coupon?.id,
          vendorOrders: { create: parts.map(({ gross, ...rest }) => rest) }, // gross database column nahi hai
        },
        include: { vendorOrders: { include: { items: true } } },
      });
    });
    await redis.del(`cart:${userId}`);                     // order ke baad cart khali
    res.status(201).json(order);
  } catch (e) {
    if (e instanceof Error && e.message === "NO_STOCK") { res.status(409).json({ error: "Not enough stock" }); return; }
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

orders.get("/orders", requireRole("CUSTOMER"), async (req, res) => { // mere orders
  try {
    res.json(await prisma.order.findMany({
      where: { customerId: res.locals.user.id },
      include: { vendorOrders: { include: { items: true } } },
      orderBy: { createdAt: "desc" },
    }));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

const previous = { PACKED: "PLACED", SHIPPED: "PACKED", DELIVERED: "SHIPPED" } as const; // sahi kram

orders.patch("/vendor-orders/:id/status", requireRole("VENDOR"), async (req, res) => {
  const input = z.object({ status: z.enum(["PACKED", "SHIPPED", "DELIVERED"]) }).safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Invalid status" }); return; }
  try {
    const result = await prisma.vendorOrder.updateMany({
           where: { id: req.params.id, vendor: { userId: res.locals.user.id }, status: previous[input.data.status], order: { paymentStatus: "PAID" } },
      data: { status: input.data.status },
    });
    if (result.count === 0) { res.status(409).json({ error: "Status change not allowed" }); return; }
    res.json({ status: input.data.status });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});