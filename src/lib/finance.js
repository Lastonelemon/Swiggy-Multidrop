export function calculateFinance(x) {
  const n = Math.max(1, Math.floor(x.customers));
  const shared = x.standardFee / n;
  const customerSavings = n * x.standardFee - x.standardFee;
  const serviceFeePerCustomer = Math.min(
    (x.orderValue * x.serviceRate) / 100,
    x.serviceCap,
  );
  const deliveryCollected = x.standardFee;
  const serviceRevenue = n * serviceFeePerCustomer;
  const sovereignPayout = n * x.partnerPayout;
  const multiPayout = x.partnerPayout * (1 + (n - 1) * 0.55);
  const sovereignContribution = n * x.standardFee - sovereignPayout;
  const multiContribution =
    deliveryCollected + serviceRevenue - multiPayout - x.operationalCost;
  return {
    n,
    shared,
    customerSavings,
    serviceFeePerCustomer,
    deliveryCollected,
    serviceRevenue,
    sovereignPayout,
    multiPayout,
    sovereignContribution,
    multiContribution,
    incrementalContribution: multiContribution - sovereignContribution,
    breakEvenCustomers: Math.max(
      1,
      Math.ceil(
        (x.partnerPayout + x.operationalCost) /
          Math.max(
            1,
            x.standardFee + serviceFeePerCustomer - x.partnerPayout * 0.55,
          ),
      ),
    ),
  };
}
