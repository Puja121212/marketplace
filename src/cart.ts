import { Router } from "express";                         // routes
import { z } from "zod";                                  // input check
import { prisma, redis, requireRole } from "./auth";      // database, redis, role checker

export const cart = Router();
const keyFor = (userId: string) => `cart:${userId}`;      // har user ki alag cart

export async function getCart(userId: string) {           // cart padhne wala function
  const saved = await redis.hgetall(keyFor(userId));      // { productId: quantity }
  const found = await prisma.product.findMany({           // taaza price database se
    where: { id: { in: Object.keys(saved) }, isActive: true },
  });
  const items = found.map((p) => ({
    productId: p.id,
    title: p.title,
    pricePaise: p.pricePaise,
    quantity: Number(saved[p.id]),                        // Redis text deta hai, number banao
  }));
  const totalPaise = items.reduce((sum, i) => sum + i.pricePaise * i.quantity, 0); // total jodo
  return { items, totalPaise };
}

cart.get("/cart", requireRole("CUSTOMER"), async (req, res) => { // cart dekho
  try {
    res.json(await getCart(res.locals.user.id));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

cart.put("/cart/items/:productId", requireRole("CUSTOMER"), async (req, res) => { // quantity set karo
  const input = z.object({ quantity: z.number().int().min(1).max(20) }).safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Quantity must be 1-20" }); return; }
  try {
    const product = await prisma.product.findFirst({ where: { id: req.params.productId, isActive: true } });
    if (!product) { res.status(404).json({ error: "Product not found" }); return; }
    if (input.data.quantity > product.stock) { res.status(409).json({ error: "Not enough stock" }); return; }
    const key = keyFor(res.locals.user.id);
    await redis.hset(key, product.id, input.data.quantity); // Redis hash mein save
    await redis.expire(key, 60 * 60 * 24 * 7);              // 7 din baad cart saaf
    res.json(await getCart(res.locals.user.id));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

cart.delete("/cart/items/:productId", requireRole("CUSTOMER"), async (req, res) => { // item hatao
  try {
    await redis.hdel(keyFor(res.locals.user.id), req.params.productId);
    res.json(await getCart(res.locals.user.id));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});