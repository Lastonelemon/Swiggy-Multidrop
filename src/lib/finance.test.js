import { describe, expect, it } from "vitest";
import { calculateFinance } from "./finance.js";

describe("Multidrop financial model", () => {
  it("splits delivery and caps the service fee separately", () => {
    const result = calculateFinance({
      customers: 4,
      standardFee: 40,
      orderValue: 300,
      serviceRate: 7.5,
      serviceCap: 15,
      partnerPayout: 30,
      operationalCost: 8,
    });
    expect(result.shared).toBe(10);
    expect(result.customerSavings).toBe(120);
    expect(result.serviceFeePerCustomer).toBe(15);
    expect(result.deliveryCollected).toBe(40);
    expect(result.serviceRevenue).toBe(60);
  });
});
