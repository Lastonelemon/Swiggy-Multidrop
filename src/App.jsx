import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bike,
  Check,
  ChevronRight,
  Clock3,
  Compass,
  Heart,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  WalletCards,
} from "lucide-react";
import { groups, menu, restaurants } from "./data/mock-data.js";
import { calculateFinance } from "./lib/finance.js";

const money = (n) => `₹${Math.round(n)}`;
const preciseMoney = (n) => `₹${Number(n).toFixed(2)}`;
const mins = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;

export default function App() {
  const [page, setPage] = useState("discover");
  const [restaurantId, setRestaurantId] = useState("mcd");
  const [cart, setCart] = useState({});
  const [method, setMethod] = useState("multi");
  const [seconds, setSeconds] = useState(300);
  const [createdPod, setCreatedPod] = useState(null);
  const [createdSeconds, setCreatedSeconds] = useState(300);
  const [demoFast, setDemoFast] = useState(true);
  const [joined, setJoined] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [query, setQuery] = useState("");
  const [mcp, setMcp] = useState({ status: "checking", tools: [], error: "" });
  const [liveRestaurants, setLiveRestaurants] = useState(null);
  const [savedAddresses, setSavedAddresses] = useState(null);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressPagination, setAddressPagination] = useState(null);
  const [addressError, setAddressError] = useState("");
  const [toast, setToast] = useState("");
  const items = menu[restaurantId] || menu.mcd;
  const restaurant =
    restaurants.find((x) => x.id === restaurantId) || restaurants[0];
  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);
  const subtotal = items.reduce(
    (a, item) => a + item.price * (cart[item.id] || 0),
    0,
  );
  const delivery = restaurant.fee;
  const service = Math.min(subtotal * 0.05, 15);
  const taxes = Math.round(subtotal * 0.05);
  const shared = delivery / Math.max(joined, 1);
  const multiEligible = cartCount <= 4;
  const total =
    subtotal + taxes + (method === "multi" ? shared + service : delivery);
  const finance = useMemo(
    () =>
      calculateFinance({
        customers: 4,
        standardFee: 40,
        orderValue: 300,
        serviceRate: 5,
        serviceCap: 15,
        partnerPayout: 30,
        operationalCost: 8,
      }),
    [],
  );

  useEffect(() => {
    if (page !== "waiting" || joined >= 8) return;
    const id = setInterval(
      () =>
        setSeconds((s) => {
          const next = Math.max(0, s - (demoFast ? 5 : 1));
          if (next === 0 && s > 0 && !createdPod) {
            if (joined === 1) {
              setMethod("sovereign");
              setToast(
                "No one else joined your pod. Converting your order to Sovereign.",
              );
              setTimeout(() => setToast(""), 4000);
            }
            setPage("payment");
          }
          return next;
        }),
      1000,
    );
    return () => clearInterval(id);
  }, [demoFast, page, joined, createdPod]);
  useEffect(() => {
    if (page !== "waiting" || !createdPod || createdPod.members >= 8) return;
    const id = setInterval(
      () =>
        setCreatedSeconds((s) => {
          const next = Math.max(0, s - (demoFast ? 5 : 1));
          if (next === 0 && s > 0) {
            if (createdPod.members === 1) {
              setMethod("sovereign");
              setToast(
                "No one else joined your pod. Converting your order to Sovereign.",
              );
              setTimeout(() => setToast(""), 4000);
            }
            setPage("payment");
          }
          return next;
        }),
      1000,
    );
    return () => clearInterval(id);
  }, [demoFast, page, createdPod]);
  useEffect(() => {
    if (page === "waiting" && joined >= 8) setPage("payment");
  }, [joined, page]);
  useEffect(() => {
    const callback = new URLSearchParams(window.location.search);
    const code = callback.get("code");
    const state = callback.get("state");
    const authError = callback.get("error");
    if (window.location.pathname === "/callback" && (code || authError)) {
      window.history.replaceState({}, "", "/");
      if (authError) {
        setMcp({
          status: "error",
          tools: [],
          error: "Swiggy sign-in was cancelled or denied.",
        });
        return;
      }
      fetch("/api/mcp/auth/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, state }),
      })
        .then((r) => r.json())
        .then((result) => {
          setMcp(result);
          setToast(
            result.status === "connected"
              ? "Swiggy MCP connected. Live tools are ready."
              : result.error || "Swiggy sign-in could not finish.",
          );
          setTimeout(() => setToast(""), 3500);
        })
        .catch(() =>
          setMcp({
            status: "error",
            tools: [],
            error: "Could not finish Swiggy sign-in.",
          }),
        );
      return;
    }
    fetch("/api/mcp/status")
      .then((r) => r.json())
      .then(setMcp)
      .catch(() =>
        setMcp({
          status: "offline",
          tools: [],
          error: "Local MCP bridge is not running",
        }),
      );
  }, []);
  const notice = (text) => {
    setToast(text);
    setTimeout(() => setToast(""), 2200);
  };
  const add = (item) =>
    setCart((c) => ({ ...c, [item.id]: (c[item.id] || 0) + 1 }));
  const minus = (item) =>
    setCart((c) => ({ ...c, [item.id]: Math.max(0, (c[item.id] || 0) - 1) }));
  const startGroup = () => {
    if (!cartCount) return notice("Add something tasty to your bag first.");
    if (!multiEligible) {
      setMethod("sovereign");
      return notice(
        "More than 4 items: Multidrop is unavailable. Choose Sovereign.",
      );
    }
    setJoined(1);
    setSeconds(300);
    setPage("waiting");
  };
  const connectMcp = async () => {
    try {
      const result = await fetch("/api/mcp/auth/start", {
        method: "POST",
      }).then((r) => r.json());
      if (result.authorizationUrl) {
        window.location.assign(result.authorizationUrl);
        return;
      }
      if (result.status === "connected") {
        setMcp({ status: "connected", tools: result.tools || [] });
        notice("Swiggy MCP connected. Live tools are ready.");
      } else notice(result.error || "Could not start Swiggy sign-in.");
    } catch {
      notice("Could not reach the local Swiggy MCP bridge.");
    }
  };
  const loadMcpAddresses = async (page = 1) => {
    try {
      const result = await fetch(`/api/mcp/addresses?page=${page}`).then((r) =>
        r.json(),
      );
      if (!result.success) {
        setAddressError(
          result.error || "Could not load saved Swiggy addresses.",
        );
        setSavedAddresses([]);
        return;
      }
      setSavedAddresses((current) =>
        page === 1
          ? result.addresses
          : [...(current || []), ...result.addresses],
      );
      setAddressPagination(result.pagination);
      setAddressError("");
    } catch {
      setAddressError("Could not reach the Swiggy address service.");
      setSavedAddresses([]);
    }
  };
  const mcpSearch = async () => {
    if (mcp.status !== "connected") {
      await connectMcp();
      return;
    }
    if (!selectedAddressId) {
      if (savedAddresses === null) {
        await loadMcpAddresses();
        notice("Choose a saved delivery address to search Swiggy.");
      } else notice("Choose a saved delivery address before searching.");
      return;
    }
    try {
      const result = await fetch("/api/mcp/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query || "burgers",
          addressId: selectedAddressId,
        }),
      }).then((r) => r.json());
      if (result.success) {
        const payload = result.data?.data || result.data;
        setLiveRestaurants(payload?.restaurants || []);
        setMcp((x) => ({
          ...x,
          status: "connected",
          tools: result.tools || x.tools,
        }));
        notice("Live Swiggy results loaded.");
      } else {
        const detail = Array.isArray(result.data)
          ? result.data
              .map((item) => item.text)
              .filter(Boolean)
              .join(" ")
          : result.data?.error?.message || result.data?.message;
        notice(result.error || detail || "MCP search unavailable.");
      }
    } catch {
      notice("MCP connection unavailable; showing demo restaurants.");
    }
  };
  const nav = [
    ["discover", "Discover", Compass],
    ["cart", "Your bag", ShoppingBag],
    ["finance", "Impact & assumptions", WalletCards],
    ["partner", "Partner view", Bike],
  ];
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand" onClick={() => setPage("discover")}>
          <img
            className="brand-mark"
            src="/food-for-thought-challenge.png"
            alt="Food for Thought Challenge"
          />
          <span className="brand-copy">
            <span>
              multidrop<span className="brand-dot">.</span>
            </span>
            <small>Powered by Swiggy</small>
          </span>
        </div>
        <div className="location">
          <MapPin size={16} />
          <span>
            <b>Koramangala</b>
            <small>Bengaluru, Karnataka</small>
          </span>
          <ChevronRight size={15} />
        </div>
        <label className="search">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurants or dishes"
          />
          <button onClick={mcpSearch}>Search</button>
        </label>
        <button className="bag-button" onClick={() => setPage("cart")}>
          <ShoppingBag size={18} />
          <span>Bag</span>
          {cartCount > 0 && <i>{cartCount}</i>}
        </button>
        <div className="avatar">A</div>
      </header>
      <div className="layout">
        <aside className="sidebar">
          <div className="side-label">YOUR TABLE</div>
          {nav.map(([key, label, Icon]) => (
            <button
              key={key}
              className={`nav-item ${page === key ? "active" : ""}`}
              onClick={() => setPage(key)}
            >
              <Icon size={18} />
              {label}
              {key === "cart" && cartCount > 0 && <em>{cartCount}</em>}
            </button>
          ))}
          <div className="side-card">
            <div className="mini-icon">
              <Sparkles size={16} />
            </div>
            <b>
              Good things
              <br />
              come together.
            </b>
            <p>Share a delivery, split the fee, keep the feast.</p>
            <button onClick={() => setPage("discover")}>
              Explore Multidrop <ArrowRight size={14} />
            </button>
          </div>
        </aside>
        <main className="main">
          {page === "discover" && (
            <>
              <div className="welcome">
                <div>
                  <div className="eyebrow">
                    MONDAY, DECEMBER 7 <span>·</span> LUNCH IS BETTER SHARED
                  </div>
                  <h1>
                    Good food.
                    <br />
                    <i>Good company.</i>
                  </h1>
                  <p>Same craving, nearby? Let’s make delivery lighter.</p>
                  <button
                    className="button-primary"
                    onClick={() => {
                      setRestaurantId("mcd");
                      setPage("restaurant");
                    }}
                  >
                    Find your next bite <ArrowRight size={16} />
                  </button>
                </div>
                <div className="welcome-art">
                  <div className="art-orbit orbit-one" />
                  <div className="art-orbit orbit-two" />
                  <img src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=85" />
                  <div className="saving-pill">
                    <span>✳</span>
                    <b>
                      Less fee,
                      <br />
                      more fries
                    </b>
                  </div>
                  <div className="art-note">
                    A little closer
                    <br />
                    goes a long way.
                  </div>
                </div>
              </div>
              <div className="section-heading">
                <div>
                  <span className="eyebrow">
                    CURATED FOR YOUR NEIGHBOURHOOD
                  </span>
                  <h2>On the menu today</h2>
                </div>
                <button className="text-button" onClick={mcpSearch}>
                  Explore with Swiggy MCP <ArrowRight size={15} />
                </button>
              </div>
              <div className="restaurant-grid">
                {restaurants
                  .filter(
                    (r) =>
                      r.name.toLowerCase().includes(query.toLowerCase()) ||
                      r.cuisine.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((r) => (
                    <button
                      className="restaurant-card"
                      key={r.id}
                      onClick={() => {
                        setRestaurantId(r.id);
                        setPage("restaurant");
                      }}
                    >
                      <div className="restaurant-photo">
                        <img src={r.image} />
                        <span>{r.tag}</span>
                        <button
                          className="heart"
                          onClick={(e) => {
                            e.stopPropagation();
                            notice("Saved to favourites");
                          }}
                        >
                          <Heart size={17} />
                        </button>
                      </div>
                      <div className="restaurant-info">
                        <div>
                          <h3>{r.name}</h3>
                          <p>{r.cuisine}</p>
                        </div>
                        <b className="rating">★ {r.rating}</b>
                      </div>
                      <div className="restaurant-meta">
                        <span>
                          <Clock3 size={14} />
                          {r.time}
                        </span>
                        <span>Delivery ₹{r.fee}</span>
                      </div>
                      <div className="card-multi">
                        <span>✳ Multidrop eligible</span>
                        <b>Save up to ₹30</b>
                      </div>
                    </button>
                  ))}
              </div>
              <div className="mcp-strip">
                <div className="mcp-icon">S</div>
                <div>
                  <b>Swiggy Food MCP</b>
                  <p>
                    {mcp.status === "connected"
                      ? `${mcp.tools?.length || 0} live tools available · Restaurant discovery ready`
                      : mcp.error ||
                        "Sign in with Swiggy to use live restaurant search."}
                  </p>
                </div>
                <span
                  className={`live-chip ${mcp.status === "connected" ? "on" : ""}`}
                >
                  {mcp.status === "connected" ? "CONNECTED" : "DEMO DATA"}
                </span>
                <button
                  onClick={mcp.status === "connected" ? mcpSearch : connectMcp}
                >
                  {mcp.status === "connected"
                    ? "Try live search"
                    : "Connect Swiggy"}{" "}
                  <ArrowRight size={14} />
                </button>
              </div>
              {liveRestaurants && (
                <>
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">LIVE RESULTS FROM SWIGGY</span>
                      <h2>Restaurants for “{query || "burgers"}”</h2>
                    </div>
                  </div>
                  {liveRestaurants.length ? (
                    <div className="restaurant-grid">
                      {liveRestaurants.map((place, index) => (
                        <article
                          className="paper live-result"
                          key={place.id || `${place.name}-${index}`}
                        >
                          <span className="eyebrow">
                            {place.availabilityStatus || "SWIGGY FOOD"}
                          </span>
                          <h3>{place.name}</h3>
                          <p>
                            {[...(place.cuisines || []), place.areaName]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          <small>
                            {place.avgRating ? `★ ${place.avgRating}` : ""}
                            {place.distanceKm != null
                              ? ` · ${place.distanceKm} km away`
                              : ""}
                            {place.deliveryTimeMinutes
                              ? ` · ${place.deliveryTimeMinutes} min`
                              : ""}
                          </small>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="empty">
                      Swiggy returned no restaurants for this search.
                    </p>
                  )}
                </>
              )}
              {savedAddresses && (
                <section className="paper address-picker">
                  <span className="eyebrow">LIVE SEARCH LOCATION</span>
                  <h2>Choose a saved delivery address</h2>
                  <p className="small-muted">
                    Swiggy requires a delivery location to search restaurants.
                    Your address is sent only to Swiggy.
                  </p>
                  {addressError ? (
                    <p className="address-error">{addressError}</p>
                  ) : savedAddresses.length ? (
                    <div className="address-options">
                      {savedAddresses.map((address, index) => (
                        <button
                          key={address.id}
                          className={`address-option ${selectedAddressId === address.id ? "selected" : ""}`}
                          onClick={() => setSelectedAddressId(address.id)}
                        >
                          <span>
                            <b>
                              {address.addressTag ||
                                address.addressCategory ||
                                `Saved address ${index + 1}`}
                            </b>
                            <small>{address.addressLine}</small>
                          </span>
                          {selectedAddressId === address.id && (
                            <Check size={16} />
                          )}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="empty">
                      No saved Swiggy addresses were returned. Add an address in
                      Swiggy, then try again.
                    </p>
                  )}
                  {addressPagination?.hasMore && (
                    <button
                      className="text-button"
                      onClick={() =>
                        loadMcpAddresses((addressPagination.page || 1) + 1)
                      }
                    >
                      Load more addresses
                    </button>
                  )}
                  {savedAddresses.length > 0 && (
                    <button
                      className="button-primary address-search"
                      disabled={!selectedAddressId}
                      onClick={mcpSearch}
                    >
                      Search with this address <ArrowRight size={14} />
                    </button>
                  )}
                </section>
              )}
            </>
          )}
          {page === "restaurant" && (
            <>
              <button className="back-link" onClick={() => setPage("discover")}>
                ← All restaurants
              </button>
              <div className="restaurant-hero">
                <img src={restaurant.image} />
                <div>
                  <span className="eyebrow">{restaurant.tag}</span>
                  <h1>{restaurant.name}</h1>
                  <p>
                    {restaurant.cuisine} <span>·</span> ★ {restaurant.rating}{" "}
                    <span>·</span> {restaurant.time}
                  </p>
                  <div className="pill-light">
                    ✳ This restaurant supports Multidrop
                  </div>
                </div>
              </div>
              <div className="section-heading menu-heading">
                <div>
                  <span className="eyebrow">MADE FOR A GOOD LUNCH</span>
                  <h2>Popular picks</h2>
                </div>
                <span className="small-muted">{items.length} items</span>
              </div>
              <div className="menu-list">
                {items.map((item) => (
                  <div className="menu-row" key={item.id}>
                    <img src={item.image} />
                    <div className="menu-description">
                      <span className={`veg ${item.veg ? "is-veg" : ""}`} />
                      <h3>{item.name}</h3>
                      <b>{money(item.price)}</b>
                      <p>{item.detail}</p>
                    </div>
                    <div className="add-control">
                      {cart[item.id] ? (
                        <>
                          <button onClick={() => minus(item)}>
                            <Minus size={14} />
                          </button>
                          <b>{cart[item.id]}</b>
                          <button onClick={() => add(item)}>
                            <Plus size={14} />
                          </button>
                        </>
                      ) : (
                        <button onClick={() => add(item)}>
                          ADD <Plus size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {cartCount > 0 && (
                <div className="sticky-cart">
                  <span>
                    <b>{cartCount} items</b>
                    <small>{money(subtotal)} subtotal</small>
                  </span>
                  <button
                    className="button-primary"
                    onClick={() => setPage("cart")}
                  >
                    View bag <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </>
          )}
          {page === "cart" && (
            <>
              <div className="eyebrow">YOUR ORDER, YOUR CALL</div>
              <h1 className="page-title">Your bag</h1>
              <p className="page-sub">
                {restaurant.name} <span>·</span> {cartCount} items
              </p>
              <div className="checkout-grid">
                <section className="paper">
                  <h2>Order summary</h2>
                  {cartCount ? (
                    items
                      .filter((i) => cart[i.id])
                      .map((i) => (
                        <div className="bill-row" key={i.id}>
                          <span>
                            {cart[i.id]} × {i.name}
                          </span>
                          <span>{money(cart[i.id] * i.price)}</span>
                        </div>
                      ))
                  ) : (
                    <p className="empty">
                      Your bag is waiting for something delicious.
                    </p>
                  )}
                  <div className="rule" />
                  <div className="bill-row">
                    <span>Item subtotal</span>
                    <span>{money(subtotal)}</span>
                  </div>
                  <div className="bill-row">
                    <span>
                      Taxes & charges <small>Estimated</small>
                    </span>
                    <span>{money(taxes)}</span>
                  </div>
                  {method === "multi" && (
                    <div className="bill-row">
                      <span>Multidrop charges</span>
                      <span>{preciseMoney(service)}</span>
                    </div>
                  )}
                  <div className="bill-row">
                    <span>Delivery · standard</span>
                    <span>{money(delivery)}</span>
                  </div>
                  <div className="rule" />
                  <div className="bill-row total">
                    <b>Total payable</b>
                    <b>
                      {money(
                        method === "multi"
                          ? subtotal + taxes + shared + service
                          : subtotal + taxes + delivery,
                      )}
                    </b>
                  </div>
                  <button
                    className="button-primary full"
                    onClick={
                      method === "multi" ? startGroup : () => setPage("payment")
                    }
                  >
                    {method === "multi"
                      ? "Find a group"
                      : "Continue with Sovereign"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </section>
                <section className="delivery-choice">
                  <span className="eyebrow">CHOOSE HOW IT GETS TO YOU</span>
                  <h2>Two ways to make it yours.</h2>
                  <div
                    className={`choice-card ${method === "sovereign" ? "selected" : ""}`}
                    onClick={() => setMethod("sovereign")}
                  >
                    <div className="choice-radio">
                      {method === "sovereign" && <Check size={12} />}
                    </div>
                    <div className="choice-copy">
                      <div className="choice-title">
                        <b>Swiggy Sovereign</b>
                        <span className="choice-tag">SOLO DELIVERY</span>
                      </div>
                      <p>Your own route, right away. No waiting for others.</p>
                      <div className="choice-cost">
                        <span>Delivery fee</span>
                        <b>{money(delivery)}</b>
                      </div>
                      <div className="choice-cost">
                        <span>Multidrop fee</span>
                        <b>—</b>
                      </div>
                    </div>
                  </div>
                  <div
                    className={`choice-card multi-choice ${method === "multi" ? "selected" : ""}`}
                    onClick={() => multiEligible && setMethod("multi")}
                    style={
                      !multiEligible
                        ? { opacity: 0.45, cursor: "not-allowed" }
                        : {}
                    }
                  >
                    <div className="choice-radio">
                      {method === "multi" && <Check size={12} />}
                    </div>
                    <div className="choice-copy">
                      <div className="choice-title">
                        <b>
                          Swiggy Multidrop <span className="spark">✳</span>
                        </b>
                        <span className="choice-tag orange">SHARE & SAVE</span>
                      </div>
                      <p>Split delivery equally among this pod’s members.</p>
                      <div className="choice-cost">
                        <span>
                          Multidrop fee · 5% of order value, up to ₹15
                        </span>
                        <b>{preciseMoney(service)}</b>
                      </div>
                    </div>
                  </div>
                  <p className="fine-print">
                    Pod cap: 8 orders. Checkout opens when the timer ends or the
                    pod fills. More than 4 items requires Sovereign.
                  </p>
                </section>
              </div>
            </>
          )}
          {page === "waiting" && (
            <>
              <div className="wait-top">
                <div>
                  <span className="eyebrow">YOUR TABLE IS OPEN</span>
                  <h1>
                    Good things take
                    <br />
                    <i>a little less time.</i>
                  </h1>
                  <p>
                    We’re looking for nearby neighbours ordering from{" "}
                    {restaurant.name}.
                  </p>
                </div>
              </div>
              <div className="progress">
                <span style={{ width: `${Math.min(100, joined * 25)}%` }} />
              </div>
              <div className="wait-stats">
                <div>
                  <Users />
                  <b>{joined} of 8</b>
                  <small>neighbours joined</small>
                </div>
                <div>
                  <WalletCards />
                  <b>{money(shared)}</b>
                  <small>delivery share each</small>
                </div>
                <div>
                  <Sparkles />
                  <b>{money(delivery - shared)}</b>
                  <small>your fee saved</small>
                </div>
              </div>
              <div className="group-actions">
                <button
                  className="paper group-card"
                  onClick={() => {
                    setJoined((n) => Math.min(8, n + 1));
                    notice("You joined the nearby group");
                  }}
                >
                  <div className="group-badge">{joined} / 8 orders</div>
                  <div className="pod-card-timer">
                    <span>TIME LEFT</span>
                    <b>{mins(seconds)}</b>
                    <small>{demoFast ? "Demo · 5×" : "5 minute window"}</small>
                  </div>
                  <h3>Koramangala lunch crew</h3>
                  <p>Same restaurant · 0.8 km away</p>
                  <div className="person-dots">
                    <i>A</i>
                    <i>R</i>
                    <i>+</i>
                    <span>Join this group</span>
                  </div>
                </button>
                {createdPod && (
                  <div className="paper group-card own-pod-card">
                    <div className="group-badge">
                      {createdPod.members} / 8 orders
                    </div>
                    <div className="pod-card-timer">
                      <span>YOUR POD · TIME LEFT</span>
                      <b>{mins(createdSeconds)}</b>
                      <small>
                        {demoFast ? "Demo · 5×" : "5 minute window"}
                      </small>
                    </div>
                    <h3>Your Koramangala pod</h3>
                    <p>Same restaurant · You started this pod</p>
                    <div className="person-dots">
                      <i>A</i>
                      <span>You’re in this group</span>
                    </div>
                  </div>
                )}
                {!createdPod && (
                  <button
                    className="paper group-card create-card"
                    onClick={() => {
                      setCreatedPod({ members: 1 });
                      setCreatedSeconds(300);
                      setJoined(1);
                      notice("Your group is open — you’re the first member");
                    }}
                  >
                    <div className="create-plus">+</div>
                    <h3>Start a new group</h3>
                    <p>Invite nearby orders to share your route.</p>
                    <span className="text-button">
                      Create group <ArrowRight size={14} />
                    </span>
                  </button>
                )}
              </div>
              <div className="wait-footer">
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={demoFast}
                    onChange={(e) => setDemoFast(e.target.checked)}
                  />
                  <span /> Accelerated demo timer
                </label>
                <button
                  className="text-button"
                  onClick={() => {
                    setPage("cart");
                    setMethod("sovereign");
                  }}
                >
                  Switch to Sovereign <ArrowRight size={14} />
                </button>
                <button
                  className="button-primary"
                  onClick={() => setPage("payment")}
                >
                  Go to checkout <ArrowRight size={15} />
                </button>
              </div>
              {(createdPod ? createdSeconds : seconds) === 0 && (
                <div className="timeout-banner">
                  No neighbours joined this time. Keep the meal moving with
                  Sovereign.{" "}
                  <button
                    onClick={() => {
                      setMethod("sovereign");
                      setPage("payment");
                    }}
                  >
                    Continue solo
                  </button>
                </div>
              )}
            </>
          )}
          {page === "payment" && (
            <div className="paper">
              <span className="eyebrow">
                CHECKOUT · {method === "multi" ? "POD CLOSED" : "SOVEREIGN"}
              </span>
              <h1 className="page-title">Choose how to pay.</h1>
              <p>
                {method === "multi" ? `${joined} pod orders` : "Solo delivery"}{" "}
                · Rider assigned after payment (simulated).
              </p>
              {[
                ["upi", "UPI"],
                ["card", "Card"],
                ["cod", "Cash on delivery"],
              ].map(([id, label]) => (
                <button
                  className={`pay-option ${paymentMethod === id ? "chosen" : ""}`}
                  key={id}
                  onClick={() => setPaymentMethod(id)}
                >
                  <b>{label}</b>
                </button>
              ))}
              <div className="bill-row">
                <span>
                  {method === "multi"
                    ? `Delivery split · ${joined} members`
                    : "Full Sovereign delivery fee"}
                </span>
                <b>{money(method === "multi" ? shared : delivery)}</b>
              </div>
              {method === "multi" && (
                <div className="bill-row">
                  <span>Multidrop fee · 5% of order value, up to ₹15</span>
                  <b>{preciseMoney(service)}</b>
                </div>
              )}
              <div className="bill-row total">
                <b>Total</b>
                <b>{money(total)}</b>
              </div>
              <button
                className="button-primary"
                onClick={() => setPage("confirmation")}
              >
                Pay {money(total)} · Demo only
              </button>
            </div>
          )}
          {page === "confirmation" && (
            <div className="confirmation">
              <div className="success-mark">
                <Check size={28} />
              </div>
              <span className="eyebrow">
                PAYMENT COMPLETE · RIDER ASSIGNED (SIMULATED)
              </span>
              <h1>
                Lunch is on
                <br />
                <i>its way to you.</i>
              </h1>
              <p>Prototype only. No real payment or order was submitted.</p>
              <div className="paper confirm-card">
                <div className="bill-row">
                  <span>{restaurant.name}</span>
                  <b>{cartCount} items</b>
                </div>
                <div className="bill-row">
                  <span>Payment method</span>
                  <b>{paymentMethod.toUpperCase()}</b>
                </div>
                <div className="bill-row">
                  <span>Delivery share · {joined} members</span>
                  <b>{money(shared)}</b>
                </div>
                <div className="bill-row">
                  <span>Multidrop fee</span>
                  <b>{preciseMoney(service)}</b>
                </div>
                <div className="bill-row">
                  <span>Taxes & charges</span>
                  <b>{money(taxes)}</b>
                </div>
                <div className="rule" />
                <div className="bill-row total">
                  <b>Total paid (simulated)</b>
                  <b>{money(total)}</b>
                </div>
              </div>
              <button
                className="button-primary"
                onClick={() => setPage("tracking")}
              >
                Track this demo order <ArrowRight size={15} />
              </button>
            </div>
          )}
          {page === "tracking" && (
            <>
              <span className="eyebrow">DEMO TRACKING · SIMULATED</span>
              <h1 className="page-title">The route, together.</h1>
              <p className="page-sub">
                Illustrative journey only · no live driver or location data
              </p>
              <div className="route-card">
                <div className="route-map">
                  <div className="street s1" />
                  <div className="street s2" />
                  <div className="street s3" />
                  <div className="route-line" />
                  <i className="pin rest-pin">M</i>
                  <i className="pin home-pin">⌂</i>
                  <i className="bike-pin">
                    <Bike />
                  </i>
                  <span className="map-label label-r">McDonald's</span>
                  <span className="map-label label-h">Your place</span>
                  <span className="map-label label-x">Neighbour stop</span>
                </div>
                <div className="route-details">
                  <div className="route-step done">
                    <i>✓</i>
                    <span>
                      <b>Group confirmed</b>
                      <small>Shared route planned · 2 stops</small>
                    </span>
                  </div>
                  <div className="route-step active">
                    <i>
                      <Bike size={14} />
                    </i>
                    <span>
                      <b>Preparing your route</b>
                      <small>Estimated 28–35 min · illustrative</small>
                    </span>
                  </div>
                  <div className="route-step">
                    <i>3</i>
                    <span>
                      <b>On the way</b>
                      <small>Delivery partner details hidden</small>
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
          {page === "finance" && (
            <>
              <span className="eyebrow">A SMALLER FEE. A SMARTER ROUTE.</span>
              <h1 className="page-title">The shared upside.</h1>
              <p className="page-sub">
                Illustrative assumptions · tune the model as you present.
              </p>
              <div className="metric-grid">
                <div className="metric-card accent">
                  <span>Customer savings · 4 orders</span>
                  <b>{money(finance.customerSavings)}</b>
                  <small>₹160 solo delivery → ₹40 shared</small>
                </div>
                <div className="metric-card">
                  <span>Multidrop service revenue</span>
                  <b>{money(finance.serviceRevenue)}</b>
                  <small>4 × capped fee at ₹15 per order</small>
                </div>
                <div className="metric-card">
                  <span>Delivery charges collected</span>
                  <b>{money(finance.deliveryCollected)}</b>
                  <small>Kept separate from service fee</small>
                </div>
              </div>
              <div className="finance-columns">
                <section className="paper">
                  <h2>Where the money goes</h2>
                  <div className="finance-bar">
                    <span>Customer delivery charges</span>
                    <b>₹40</b>
                    <i style={{ width: "32%" }} />
                  </div>
                  <div className="finance-bar">
                    <span>Partner payout assumption</span>
                    <b>−{money(finance.multiPayout)}</b>
                    <i style={{ width: "48%" }} />
                  </div>
                  <div className="finance-bar">
                    <span>Multidrop fee revenue</span>
                    <b>+{money(finance.serviceRevenue)}</b>
                    <i style={{ width: "60%" }} />
                  </div>
                  <div className="finance-bar">
                    <span>Incremental ops assumption</span>
                    <b>−₹8</b>
                    <i style={{ width: "12%" }} />
                  </div>
                  <div className="rule" />
                  <div className="bill-row total">
                    <b>Estimated net contribution</b>
                    <b>{money(finance.multiContribution)}</b>
                  </div>
                  <small className="small-muted">
                    Multidrop illustrative contribution; not audited Swiggy
                    economics.
                  </small>
                </section>
                <section className="paper">
                  <h2>Model assumptions</h2>
                  <div className="assumption">
                    <span>Customers grouped</span>
                    <b>4</b>
                  </div>
                  <div className="assumption">
                    <span>Standard delivery</span>
                    <b>₹40 / order</b>
                  </div>
                  <div className="assumption">
                    <span>Partner payout</span>
                    <b>₹30 base + 55% per added stop</b>
                  </div>
                  <div className="assumption">
                    <span>Multidrop service fee</span>
                    <b>5% · capped ₹15</b>
                  </div>
                  <div className="assumption">
                    <span>Added operating cost</span>
                    <b>₹8 / group</b>
                  </div>
                  <div className="callout">
                    Savings are delivery charges avoided by customers. They are
                    not counted as Swiggy profit.
                  </div>
                </section>
              </div>
            </>
          )}
          {page === "partner" && (
            <>
              <span className="eyebrow">DELIVERY PARTNER VIEW · SIMULATED</span>
              <h1 className="page-title">Your next stop.</h1>
              <p className="page-sub">
                The partner view stays neutral before pickup.
              </p>
              <div className="partner-card">
                <div className="partner-head">
                  <div className="partner-avatar">
                    <Bike />
                  </div>
                  <div>
                    <b>Delivery task · #MD-2084</b>
                    <small>Assigned · 2 stops</small>
                  </div>
                  <span className="neutral">PICKUP</span>
                </div>
                <div className="partner-route">
                  <div>
                    <span className="route-dot orange-dot" />
                    <b>{restaurant.name}</b>
                    <small>Pickup · Koramangala</small>
                  </div>
                  <div>
                    <span className="route-dot" />
                    <b>Delivery stop 1</b>
                    <small>Address revealed after pickup</small>
                  </div>
                  <div>
                    <span className="route-dot" />
                    <b>Delivery stop 2</b>
                    <small>Address revealed after pickup</small>
                  </div>
                </div>
                <div className="privacy-note">
                  <Check size={15} /> No customer phone, chat or delivery-option
                  labels are shown before pickup.
                </div>
                <p className="proposal-note">
                  Proposed rule for prototype: cancellation within 50 m after
                  pickup may incur a penalty for Multidrop only. This is not an
                  existing Swiggy policy.
                </p>
              </div>
            </>
          )}
        </main>
      </div>
      {toast && <div className="toast">{toast}</div>}
      <footer className="app-footer">
        <span>Multidrop</span>
        <span>
          Hackathon prototype · Independent concept · Not an existing Swiggy
          feature
        </span>
        <button onClick={() => setPage("finance")}>
          Business impact <ArrowRight size={13} />
        </button>
      </footer>
    </div>
  );
}
