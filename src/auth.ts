import { Router, Request, Response, NextFunction } from "express"; // Express ke tools
import { PrismaClient, Prisma } from "@prisma/client";   // database client
import bcrypt from "bcryptjs";                           // password hashing
import jwt from "jsonwebtoken";                          // token
import { z } from "zod";                                 // input validation
import Redis from "ioredis";                       // Redis se baat karne wali library
import { randomBytes } from "crypto";              // random string banane ke liye

export const redis = new Redis("redis://localhost:6379");// Docker wale Redis se connect

async function issueTokens(user: { id: string; role: string }) {  // dono token banane wala function
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: "15m" }); // access token
  const refreshToken = randomBytes(32).toString("hex");           // lambi random string
  await redis.set(`refresh:${refreshToken}`, user.id, "EX", 60 * 60 * 24 * 7); // 7 din baad apne aap delete
  return { token, refreshToken };                                 // dono wapas do
}

export const prisma = new PrismaClient();                // database connection                     // database connection
const secret = process.env.JWT_SECRET!;                  // .env se secret (! = value zaroor hai)
export const auth = Router();                            // auth ke routes ka group

const registerInput = z.object({                         // register mein kya chahiye
  name: z.string().min(2),                               // kam se kam 2 letters
  email: z.string().email(),                             // sahi email
  password: z.string().min(8),                           // kam se kam 8 characters
});

auth.post("/register", async (req, res) => {             // POST /register
  const input = registerInput.safeParse(req.body);       // data check karo
  if (!input.success) {                                  // galat data
    res.status(400).json({ error: "Invalid input" });    // 400 = bad request
    return;                                              // yahin ruk jao
  }
  const { name, email, password } = input.data;          // values nikalo
  try {
    const passwordHash = await bcrypt.hash(password, 10); // password ko hash karo
    const user = await prisma.user.create({              // database mein user banao
      data: { name, email: email.toLowerCase(), passwordHash }, // role default CUSTOMER
    });
    res.status(201).json({ id: user.id, email: user.email, role: user.role }); // hash wapas mat bhejo
  } catch (e) {                                          // error pakdo
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") { // duplicate
      res.status(409).json({ error: "Email already registered" });
      return;
    }
    console.error(e);                                    // terminal mein error dikhao
    res.status(500).json({ error: "Server error" });
  }
});

auth.post("/login", async (req, res) => {                // POST /login
  const { email, password } = req.body;                  // user ka bheja data
  if (typeof email !== "string" || typeof password !== "string") { // type check
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  try {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } }); // user dhundo
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) { // password milao
      res.status(401).json({ error: "Wrong email or password" });
      return;
    }
      res.json(await issueTokens(user));             // dono token bhejo                               // token bhejo
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

export function requireRole(...roles: string[]) {        // kaunse roles allowed hain
  return (req: Request, res: Response, next: NextFunction) => { // middleware = beech ka checker
    const token = req.headers.authorization?.replace("Bearer ", ""); // header se token
    try {
      const user = jwt.verify(token ?? "", secret) as { id: string; role: string }; // token asli hai?
      if (!roles.includes(user.role)) {                  // role allowed nahi
        res.status(403).json({ error: "Not allowed" });
        return;
      }
      res.locals.user = user;                            // aage ke code ke liye save
      next();                                            // aage jane do
    } catch {
      res.status(401).json({ error: "Please log in" });  // token galat ya expired
    }
  };
}
auth.post("/refresh", async (req, res) => {        // naya access token
  try {
    const key = `refresh:${req.body.refreshToken}`; // Redis ki key
    const userId = await redis.getdel(key);        // padho aur delete karo (ek hi baar use)
    const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null; // user dhundo
    if (!user) {                                   // token galat ya expired
      res.status(401).json({ error: "Please log in" });
      return;
    }
    res.json(await issueTokens(user));             // naye dono token
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

auth.post("/logout", async (req, res) => {         // logout
  try {
    await redis.del(`refresh:${req.body.refreshToken}`); // refresh token mitao
    res.json({ message: "Logged out" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});