export const POD_STATUS = Object.freeze({
  OPEN: "OPEN",
  FULL: "FULL",
  LOCKED: "LOCKED",
  PAYMENT_PENDING: "PAYMENT_PENDING",
  CONFIRMED: "CONFIRMED",
  DISPATCHED: "DISPATCHED",
  COMPLETED: "COMPLETED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
});
export const POD_RULES = Object.freeze({
  maxOrders: 4,
  maxItems: 8,
  maxItemsPerOrder: 4,
  windowMs: 5 * 60 * 1000,
  maxRequestsPerOrder: 3,
  maxDetourKm: 2.5,
});
const transitions = {
  OPEN: ["FULL", "LOCKED", "EXPIRED", "CANCELLED"],
  FULL: ["LOCKED", "CANCELLED"],
  LOCKED: ["PAYMENT_PENDING", "CANCELLED"],
  PAYMENT_PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["COMPLETED"],
  EXPIRED: [],
  CANCELLED: [],
  COMPLETED: [],
};
export function haversineKm(a, b) {
  const r = 6371,
    rad = (x) => (x * Math.PI) / 180,
    dLat = rad(b.lat - a.lat),
    dLon = rad(b.lng - a.lng),
    v =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(v));
}
export function canTransition(from, to) {
  return (transitions[from] || []).includes(to);
}
export function movePod(pod, status) {
  if (!canTransition(pod.status, status))
    throw new Error(`Invalid pod transition ${pod.status} → ${status}`);
  return { ...pod, status, updatedAt: Date.now() };
}
export function deliveryShare(standardFee, orderCount) {
  return orderCount > 0 ? standardFee / orderCount : standardFee;
}
export function multidropFee(orderValue, rate = 5, cap = 15) {
  return Math.min((orderValue * rate) / 100, cap);
}
export function checkOrderEligibility(order, rules = POD_RULES) {
  if (!order.restaurantId)
    return { eligible: false, reason: "Restaurant is required." };
  if (!Number.isInteger(order.itemCount) || order.itemCount < 1)
    return { eligible: false, reason: "Add at least one food item." };
  if (order.itemCount > rules.maxItemsPerOrder)
    return {
      eligible: false,
      reason: `More than ${rules.maxItemsPerOrder} food items requires Sovereign.`,
    };
  if (
    !order.destination ||
    !Number.isFinite(order.destination.lat) ||
    !Number.isFinite(order.destination.lng)
  )
    return { eligible: false, reason: "Delivery location is required." };
  return { eligible: true };
}
export function scorePod(pod, order, now = Date.now(), rules = POD_RULES) {
  const remains = Math.max(0, pod.expiresAt - now);
  const dist = haversineKm(pod.centroid, order.destination);
  const detour = (pod.routeDistanceKm || 0) + dist - (pod.routeDistanceKm || 0);
  if (
    pod.restaurantId !== order.restaurantId ||
    pod.status !== "OPEN" ||
    remains <= 0 ||
    pod.orders.length >= rules.maxOrders ||
    pod.totalItems + order.itemCount > rules.maxItems ||
    detour > rules.maxDetourKm
  )
    return null;
  const route = 1 - Math.min(detour / rules.maxDetourKm, 1);
  const density = 1 - pod.orders.length / rules.maxOrders;
  const capacity = 1 - (pod.totalItems + order.itemCount) / rules.maxItems;
  const time = Math.min(remains / rules.windowMs, 1);
  const proximity = 1 - Math.min(dist / rules.maxDetourKm, 1);
  return {
    podId: pod.id,
    score: Math.round(
      (route * 0.5 +
        proximity * 0.18 +
        density * 0.12 +
        capacity * 0.12 +
        time * 0.08) *
        100,
    ),
    distanceKm: +dist.toFixed(2),
    detourKm: +detour.toFixed(2),
    remainingMs: remains,
  };
}
export function rankPods(pods, order, now = Date.now(), rules = POD_RULES) {
  const eligibility = checkOrderEligibility(order, rules);
  if (!eligibility.eligible) return [];
  return pods
    .map((p) => scorePod(p, order, now, rules))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
}
export function createPod(
  order,
  {
    id = `POD-${Date.now()}`,
    now = Date.now(),
    windowMs = POD_RULES.windowMs,
  } = {},
) {
  const valid = checkOrderEligibility(order);
  if (!valid.eligible) throw new Error(valid.reason);
  return {
    id,
    restaurantId: order.restaurantId,
    status: "OPEN",
    createdAt: now,
    updatedAt: now,
    expiresAt: now + windowMs,
    orders: [
      {
        id: order.id,
        itemCount: order.itemCount,
        orderValue: order.orderValue || 0,
        destination: { ...order.destination },
      },
    ],
    totalItems: order.itemCount,
    centroid: { ...order.destination },
    routeDistanceKm: 0,
    requestsForOrder: 1,
  };
}
export function joinPod(
  pod,
  order,
  { now = Date.now(), rules = POD_RULES } = {},
) {
  const eligibility = checkOrderEligibility(order, rules);
  if (!eligibility.eligible) throw new Error(eligibility.reason);
  if (!scorePod(pod, order, now, rules))
    throw new Error("This pod is no longer compatible or open.");
  const orders = [
    ...pod.orders,
    {
      id: order.id,
      itemCount: order.itemCount,
      orderValue: order.orderValue || 0,
      destination: { ...order.destination },
    },
  ];
  const totalItems = pod.totalItems + order.itemCount;
  const centroid = orders.reduce(
    (a, o) => ({
      lat: a.lat + o.destination.lat / orders.length,
      lng: a.lng + o.destination.lng / orders.length,
    }),
    { lat: 0, lng: 0 },
  );
  const next = { ...pod, orders, totalItems, centroid, updatedAt: now };
  if (orders.length >= rules.maxOrders || totalItems >= rules.maxItems)
    next.status = "FULL";
  return next;
}
export function expirePod(pod, now = Date.now()) {
  if (pod.status === "FULL")
    return { ...pod, status: "LOCKED", updatedAt: now };
  if (pod.status !== "OPEN" || pod.expiresAt > now) return pod;
  return {
    ...pod,
    status: pod.orders.length >= 2 ? "LOCKED" : "EXPIRED",
    updatedAt: now,
  };
}
