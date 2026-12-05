import { Router, Request, Response } from "express";    // Express tools
import { z } from "zod";                                // input check
import { prisma, requireRole } from "./auth";  
import { syncProduct } from "./search";         // database aur role checker

export const products = Router();                       // product routes ka group

const productInput = z.object({                         // product ka data
  title: z.string().trim().min(3),                      // naam
  description: z.string().trim().min(10),               // details
  category: z.string().trim().min(2),                   // category
  pricePaise: z.number().int().positive(),              // price paise mein
  stock: z.number().int().min(0),                       // negative nahi
});

function safe(fn: (req: Request, res: Response) => Promise<void>) { // error pakadne wala wrapper
  return (req: Request, res: Response) => {
    fn(req, res).catch((e) => {                         // koi bhi error aaye
      console.error(e);
      res.status(500).json({ error: "Server error" });
    });
  };
}

async function myShop(userId: string) {                 // login user ki approved shop
  return prisma.vendor.findFirst({ where: { userId, status: "APPROVED" } });
}

products.get("/products", safe(async (req, res) => {    // sabke liye list
  res.json(await prisma.product.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } }));
}));

products.get("/products/:id", safe(async (req, res) => { // ek product
  const product = await prisma.product.findFirst({ where: { id: req.params.id, isActive: true } });
  if (!product) { res.status(404).json({ error: "Not found" }); return; }
  res.json(product);
}));

products.post("/products", requireRole("VENDOR"), safe(async (req, res) => { // add
  const input = productInput.safeParse(req.body);
  const shop = await myShop(res.locals.user.id);
  if (!input.success) { res.status(400).json({ error: "Invalid input" }); return; }
  if (!shop) { res.status(403).json({ error: "Shop not approved" }); return; }
  const data = input.data as Required<typeof input.data>; // saari fields maujood hain
    const created = await prisma.product.create({ data: { ...data, vendorId: shop.id, imageKeys: [] } });
  await syncProduct(created.id);
  res.status(201).json(created);
}));

products.patch("/products/:id", requireRole("VENDOR"), safe(async (req, res) => { // edit
  const input = productInput.partial().safeParse(req.body); // partial = kuch fields bhi chalengi
  const shop = await myShop(res.locals.user.id);
  if (!input.success) { res.status(400).json({ error: "Invalid input" }); return; }
  if (!shop) { res.status(403).json({ error: "Shop not approved" }); return; }
  const result = await prisma.product.updateMany({      // sirf apni shop ka product
    where: { id: req.params.id, vendorId: shop.id },
    data: input.data,
  });
  if (result.count === 0) { res.status(404).json({ error: "Not found" }); return; }
    await syncProduct(req.params.id);
  res.json({ message: "Updated" });
}));

products.delete("/products/:id", requireRole("VENDOR"), safe(async (req, res) => { // delete
  const shop = await myShop(res.locals.user.id);
  if (!shop) { res.status(403).json({ error: "Shop not approved" }); return; }
  const result = await prisma.product.updateMany({      // soft delete: sirf chhupao
    where: { id: req.params.id, vendorId: shop.id },
    data: { isActive: false },
  });
  if (result.count === 0) { res.status(404).json({ error: "Not found" }); return; }
    await syncProduct(req.params.id);
  res.json({ message: "Deleted" });
}));