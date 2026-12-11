import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import app from "./app";
import { prisma, redis } from "./auth";

const email = `test${Date.now()}@test.com`;      // har baar naya email
const password = "password123";

afterAll(async () => {                           // test ke baad connections band
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
  redis.disconnect();
});

describe("auth and roles", () => {
  it("registers a new customer", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "Test User", email, password });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe("CUSTOMER");
  });

  it("rejects a duplicate email", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "Test User", email, password });
    expect(res.status).toBe(409);
  });

  it("rejects a wrong password", async () => {
    const res = await request(app).post("/api/auth/login").send({ email, password: "wrongpass1" });
    expect(res.status).toBe(401);
  });

  it("blocks a customer from admin analytics", async () => {
    const login = await request(app).post("/api/auth/login").send({ email, password });
    expect(login.status).toBe(200);
    const res = await request(app).get("/api/admin/analytics").set("Authorization", `Bearer ${login.body.token}`);
    expect(res.status).toBe(403);
  });

  it("requires login for the cart", async () => {
    const res = await request(app).get("/api/cart");
    expect(res.status).toBe(401);
  });
});