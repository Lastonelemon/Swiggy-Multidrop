import { describe, expect, it } from "vitest";
import {
  POD_STATUS,
  createPod,
  deliveryShare,
  expirePod,
  joinPod,
  multidropFee,
  rankPods,
} from "./pods.js";
const order = (id, lat = 12.93, lng = 77.62, itemCount = 2) => ({
  id,
  restaurantId: "mcd",
  itemCount,
  orderValue: 200,
  destination: { lat, lng },
});
describe("pod matching constraints", () => {
  it("rejects other restaurants, expired pods, orders over four and ninth total item", () => {
    const p = createPod(order("a", 12.93, 77.62, 4), { now: 100 });
    expect(
      rankPods([p], { ...order("b"), restaurantId: "different" }, 101),
    ).toHaveLength(0);
    expect(() =>
      joinPod(p, order("b", 12.93, 77.62, 5), { now: 101 }),
    ).toThrow();
    expect(() => createPod(order("x", 12.93, 77.62, 5))).toThrow();
    expect(
      rankPods([p], order("b", 12.93, 77.62, 3), p.expiresAt),
    ).toHaveLength(0);
  });
  it("allows 4 orders and 8 total items, then closes the pod", () => {
    let p = createPod(order("a", 12.93, 77.62, 2), { now: 100 });
    p = joinPod(p, order("b", 12.931, 77.621, 2), { now: 101 });
    p = joinPod(p, order("c", 12.932, 77.622, 2), { now: 102 });
    p = joinPod(p, order("d", 12.933, 77.623, 2), { now: 103 });
    expect(p.orders).toHaveLength(4);
    expect(p.totalItems).toBe(8);
    expect(p.status).toBe(POD_STATUS.FULL);
    expect(() => joinPod(p, order("e"), { now: 104 })).toThrow();
  });
  it("locks a multi-customer pod at timeout and expires a solo pod", () => {
    const p = createPod(order("a"), { now: 1, windowMs: 100 });
    expect(expirePod(p, 102).status).toBe("EXPIRED");
    expect(
      expirePod(joinPod(p, order("b", 12.931, 77.621), { now: 2 }), 102).status,
    ).toBe("LOCKED");
  });
  it("ranks for route compatibility and calculates independent fees", () => {
    const p = createPod(order("a"), { now: 10 });
    expect(
      rankPods([p], order("b", 12.931, 77.621), 11)[0].score,
    ).toBeGreaterThan(0);
    expect(deliveryShare(40, 3)).toBeCloseTo(13.333, 2);
    expect(multidropFee(100)).toBe(5);
    expect(multidropFee(500)).toBe(15);
  });
});
