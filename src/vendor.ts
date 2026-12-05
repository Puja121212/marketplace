import { Router } from "express";                       // routes banane ke liye
import { Prisma } from "@prisma/client";                // Prisma ke error types
import { z } from "zod";                                // input check
import { prisma, requireRole } from "./auth";           // database aur role checker

export const vendors = Router();                        // vendor routes ka group

vendors.post("/vendors", requireRole("CUSTOMER"), async (req, res) => { // customer apply karega
  const input = z.object({ shopName: z.string().trim().min(3) }).safeParse(req.body); // naam check
  if (!input.success) {
    res.status(400).json({ error: "Shop name needs 3+ characters" });
    return;
  }
  try {
    const vendor = await prisma.vendor.create({         // nayi shop
      data: { userId: res.locals.user.id, shopName: input.data.shopName }, // status default PENDING
    });
    res.status(201).json(vendor);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") { // duplicate
      res.status(409).json({ error: "Already applied or shop name taken" });
      return;
    }
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

vendors.patch("/admin/vendors/:id", requireRole("ADMIN"), async (req, res) => { // sirf admin
  const input = z.object({ status: z.enum(["APPROVED", "REJECTED"]) }).safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  try {
    const result = await prisma.$transaction(async (tx) => { // dono kaam ho ya koi nahi
      const vendor = await tx.vendor.update({           // shop ka status badlo
        where: { id: req.params.id },
        data: { status: input.data.status },
      });
      await tx.user.update({                            // user ka role badlo
        where: { id: vendor.userId },
        data: { role: input.data.status === "APPROVED" ? "VENDOR" : "CUSTOMER" },
      });
      return vendor;
    });
    res.json(result);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") { // record nahi mila
      res.status(404).json({ error: "Vendor not found" });
      return;
    }
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});