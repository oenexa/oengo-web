import { API_BASE_URL } from "./constants";

// ── Enterprise Structured API Error System ──────────────────────────────────
export type ApiErrorCode =
  | "ERR_BAD_REQUEST"
  | "ERR_VALIDATION_FAILED"
  | "ERR_UNAUTHORIZED"
  | "ERR_FORBIDDEN"
  | "ERR_KYC_VERIFICATION_REQUIRED"
  | "ERR_RESOURCE_NOT_FOUND"
  | "ERR_CONFLICT_DUPLICATE"
  | "ERR_INSUFFICIENT_FUNDS"
  | "ERR_LEDGER_IMBALANCE"
  | "ERR_ESCROW_LOCKED"
  | "ERR_INVALID_SECURITY_CODE"
  | "ERR_DATABASE_OPERATION"
  | "ERR_INTERNAL_SERVER"
  | "ERR_NETWORK_UNREACHABLE"
  | string;

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly requestId?: string;
  public readonly timestamp?: string;
  public readonly details?: Record<string, unknown>;

  constructor(params: {
    message: string;
    status: number;
    code?: ApiErrorCode;
    requestId?: string;
    timestamp?: string;
    details?: Record<string, unknown>;
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.code = params.code || "ERR_INTERNAL_SERVER";
    this.requestId = params.requestId;
    this.timestamp = params.timestamp;
    this.details = params.details;
  }

  public isKYCRequired(): boolean {
    return this.code === "ERR_KYC_VERIFICATION_REQUIRED";
  }

  public isInsufficientFunds(): boolean {
    return this.code === "ERR_INSUFFICIENT_FUNDS" || this.status === 402;
  }

  public isUnauthorized(): boolean {
    return this.code === "ERR_UNAUTHORIZED" || this.status === 401;
  }

  public isNotFound(): boolean {
    return this.code === "ERR_RESOURCE_NOT_FOUND" || this.status === 404;
  }

  public isValidationError(): boolean {
    return this.code === "ERR_VALIDATION_FAILED" || this.status === 422;
  }
}

export async function parseApiError(res: Response, fallbackMessage: string, preParsedBody?: Record<string, unknown> | null): Promise<ApiClientError> {
  const body = preParsedBody ?? (await res.json().catch(() => ({})));
  const headerReqId = res.headers?.get("X-Request-ID") || undefined;
  return new ApiClientError({
    message: body.error || body.message || fallbackMessage,
    status: res.status,
    code: body.code || (res.status === 404 ? "ERR_RESOURCE_NOT_FOUND" : res.status === 401 ? "ERR_UNAUTHORIZED" : "ERR_BAD_REQUEST"),
    requestId: body.requestId || headerReqId,
    timestamp: body.timestamp,
    details: body.details,
  });
}

// ── Authentication & Auth State ─────────────────────────────────────────────
export function getActiveUserId(fallback: string): string {
  if (typeof window !== "undefined") {
    return localStorage.getItem("oengo_user_id") || fallback;
  }
  return fallback;
}

import { 
  WalletData, 
  CoinProfile,
  Restaurant, 
  RestaurantProfile, 
  MenuItem, 
  OrderData, 
  CardPaymentData 
} from "@/types";

// ── Wallet & Coin APIs ───────────────────────────────────────────────────────
export async function getWallet(userId = getActiveUserId("user_customer")): Promise<WalletData> {
  const res = await fetch(`${API_BASE_URL}/wallet/${userId}`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch wallet");
  const data = await res.json();
  return data.wallets;
}

export async function depositWallet(userId = getActiveUserId("user_customer"), amount: number): Promise<number> {
  const res = await fetch(`${API_BASE_URL}/wallet/deposit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, amount })
  });
  if (!res.ok) {
    throw await parseApiError(res, "Failed to deposit to wallet");
  }
  const data = await res.json();
  return data.newBalanceEUR;
}

export async function verifyCustomerKYC(
  userId = getActiveUserId("user_customer"), 
  tier = 2, 
  docType = "PASSPORT", 
  docNumber = ""
): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE_URL}/kyc/customer/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, tier, docType, docNumber })
  });
  if (!res.ok) {
    throw await parseApiError(res, "Customer KYC verification failed");
  }
  return await res.json();
}

export async function getCoinProfile(userId = getActiveUserId("user_customer")): Promise<CoinProfile> {
  const res = await fetch(`${API_BASE_URL}/coins/${userId}`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch coins");
  return await res.json();
}

export async function redeemCoins(userId = getActiveUserId("user_customer"), coins: number, subtotal: number): Promise<number> {
  const res = await fetch(`${API_BASE_URL}/coins/redeem`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, coins, subtotal })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw await parseApiError(res, "Failed to redeem coins", data);
  return data.discountEUR;
}

// ── Commission APIs ─────────────────────────────────────────────────────────
export async function getCommission(): Promise<number> {
  const res = await fetch(`${API_BASE_URL}/admin/dashboard`);
  if (!res.ok) return 5.0;
  const data = await res.json();
  return data.stats?.defaultCommissionPct ?? 5.0;
}

export async function updateCommission(ratePct: number): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/admin/commission`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ratePct })
  });
  if (!res.ok) throw await parseApiError(res, "Failed to update commission");
}

// ── Restaurant & Menu APIs ──────────────────────────────────────────────────
export async function getRestaurants(cuisine?: string, search?: string): Promise<Restaurant[]> {
  const params = new URLSearchParams();
  if (cuisine && cuisine !== "ALL") params.append("cuisine", cuisine);
  if (search) params.append("search", search);

  const res = await fetch(`${API_BASE_URL}/restaurants?${params.toString()}`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch restaurants");
  const data = await res.json();
  return data.restaurants || [];
}

export async function getRestaurantProfile(restaurantId: string): Promise<RestaurantProfile> {
  const res = await fetch(`${API_BASE_URL}/restaurants/${restaurantId}`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch restaurant profile");
  const data = await res.json();
  return data.restaurant;
}

export async function updateRestaurantProfile(
  restaurantId: string, 
  updates: Partial<Restaurant>
): Promise<Restaurant> {
  const res = await fetch(`${API_BASE_URL}/restaurants/${restaurantId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates)
  });
  if (!res.ok) throw await parseApiError(res, "Failed to update restaurant profile");
  const data = await res.json();
  return data.restaurant;
}

export async function getRestaurantMenu(restaurantId: string): Promise<MenuItem[]> {
  const res = await fetch(`${API_BASE_URL}/restaurants/${restaurantId}/menu`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch menu");
  const data = await res.json();
  return data.menu || [];
}

export async function addDish(
  restaurantId: string, 
  dishData: Omit<MenuItem, "id" | "priceONXC">
): Promise<MenuItem> {
  const res = await fetch(`${API_BASE_URL}/restaurants/${restaurantId}/menu`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dishData)
  });
  if (!res.ok) throw await parseApiError(res, "Failed to add dish");
  const data = await res.json();
  return data.item;
}

export async function updateDish(
  restaurantId: string, 
  itemId: string, 
  updates: Partial<MenuItem>
): Promise<MenuItem> {
  const res = await fetch(`${API_BASE_URL}/restaurants/${restaurantId}/menu/${itemId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates)
  });
  if (!res.ok) throw await parseApiError(res, "Failed to update dish");
  const data = await res.json();
  return data.item;
}

export async function deleteDish(restaurantId: string, itemId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/restaurants/${restaurantId}/menu/${itemId}`, {
    method: "DELETE"
  });
  if (!res.ok) throw await parseApiError(res, "Failed to delete dish");
}

export async function getRestaurantOrders(restaurantId: string, status?: string): Promise<OrderData[]> {
  const url = status 
    ? `${API_BASE_URL}/orders?restaurantId=${restaurantId}&status=${status}` 
    : `${API_BASE_URL}/orders?restaurantId=${restaurantId}`;
  const res = await fetch(url);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch orders");
  const data = await res.json();
  return data.orders || [];
}

// ── Payment APIs ────────────────────────────────────────────────────────────
export interface ConfirmCardPayload {
  cardNumber: string;
  cardHolderName: string;
  cardExpMonth: string;
  cardExpYear: string;
  cardCvc: string;
  saveCard?: boolean;
}

export async function confirmCardPayment(payload: ConfirmCardPayload): Promise<CardPaymentData> {
  const res = await fetch(`${API_BASE_URL}/payments/confirm-card`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw await parseApiError(res, "Card payment confirmation failed", data);
  }
  return {
    transactionId: data.transactionId,
    brand: data.cardPayment?.brand || data.brand || "Visa",
    last4: data.cardPayment?.last4 || data.last4 || "4242"
  };
}

export async function instantPay(userId: string, method: string, amount: number): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE_URL}/payments/instant-pay`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, method, amount })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw await parseApiError(res, "Instant pay failed", data);
  return data;
}

// ── Order & Tracking Lifecycle APIs ─────────────────────────────────────────
export interface CreateOrderPayload {
  buyerId?: string;
  restaurantId: string;
  amount: number;
  deliveryFee: number;
  tip: number;
  commissionPct: number;
  paymentMethod: string;
  cardPayment?: CardPaymentData | null;
  items: Array<Record<string, unknown>>;
}

export async function createOrder(payload: CreateOrderPayload): Promise<OrderData> {
  const res = await fetch(`${API_BASE_URL}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      buyerId: payload.buyerId || getActiveUserId("user_customer"),
      ...payload
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw await parseApiError(res, "Failed to create order", data);
  }
  return data.order;
}

export async function acceptOrder(orderId: string, etaMinutes?: number): Promise<OrderData> {
  const res = await fetch(`${API_BASE_URL}/orders/${orderId}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ etaMinutes: etaMinutes ?? 15 })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw await parseApiError(res, "Failed to accept order", data);
  return data.order;
}

export async function readyOrder(orderId: string): Promise<OrderData> {
  const res = await fetch(`${API_BASE_URL}/orders/${orderId}/ready`, {
    method: "POST",
    headers: { "Content-Type": "application/json" }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw await parseApiError(res, "Failed to mark order ready", data);
  return data.order;
}

export async function declineOrder(orderId: string, reason?: string): Promise<OrderData> {
  const res = await fetch(`${API_BASE_URL}/orders/${orderId}/decline`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw await parseApiError(res, "Failed to decline order", data);
  return data.order;
}

export async function assignCourier(orderId: string, courierId = getActiveUserId("user_courier")): Promise<OrderData> {
  const res = await fetch(`${API_BASE_URL}/orders/${orderId}/assign-courier`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ courierId })
  });
  if (!res.ok) {
    return { id: orderId, courierId, status: "READY_FOR_PICKUP" } as unknown as OrderData;
  }
  const data = await res.json();
  return data.order || ({ id: orderId, courierId, status: "READY_FOR_PICKUP" } as unknown as OrderData);
}

export async function confirmPickup(orderId: string, barcode: string): Promise<OrderData> {
  const res = await fetch(`${API_BASE_URL}/orders/${orderId}/confirm-pickup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ barcode })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw await parseApiError(res, "Failed to confirm pickup", data);
  return data.order;
}

export async function confirmDelivery(orderId: string, code: string): Promise<OrderData> {
  const res = await fetch(`${API_BASE_URL}/orders/${orderId}/confirm-delivery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw await parseApiError(res, "Failed to confirm delivery", data);
  return data.order;
}

// ── Rider APIs ──────────────────────────────────────────────────────────────
export async function getRiderProfile(riderId = getActiveUserId("user_courier")): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE_URL}/rider/profile?riderId=${riderId}`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch rider profile");
  const data = await res.json();
  return data.rider;
}

export async function toggleRiderStatus(riderId = getActiveUserId("user_courier"), isOnline: boolean): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE_URL}/rider/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ riderId, isOnline })
  });
  if (!res.ok) throw await parseApiError(res, "Failed to toggle rider status");
  const data = await res.json();
  return data.rider;
}

export async function getRiderJobs(riderId = getActiveUserId("user_courier")): Promise<OrderData[]> {
  const res = await fetch(`${API_BASE_URL}/rider/jobs?riderId=${riderId}`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch rider jobs");
  const data = await res.json();
  return data.jobs || [];
}

// ── Admin APIs ──────────────────────────────────────────────────────────────
export async function getAdminDashboard(): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE_URL}/admin/dashboard`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch admin dashboard");
  const data = await res.json();
  return data.stats;
}

// ── Customer Profile & Recommendations ──────────────────────────────────────
export async function getCustomerProfile(userId = getActiveUserId("user_customer")): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE_URL}/customer/profile?userId=${userId}`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch profile");
  const data = await res.json();
  return data.profile;
}

export async function getRecommendations(): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE_URL}/recommendations`);
  if (!res.ok) throw await parseApiError(res, "Failed to fetch recommendations");
  const data = await res.json();
  return data.recommendations;
}

export interface AuthResponse { user: { id: string; role: string; name?: string; email?: string; kycStatus: string }; token?: string; [key: string]: unknown }

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) {
    throw await parseApiError(res, 'Failed to login');
  }
  return res.json();
}

export interface RegisterUserPayload {
  name: string;
  email: string;
  password: string;
  role: string;
  phone?: string;
  businessName?: string;
  vatId?: string;
  iban?: string;
  bic?: string;
  businessAddress?: string;
  country?: string;
  gdprConsent?: boolean;
}

export async function registerUser(payload: RegisterUserPayload | string, email?: string, password?: string, role?: string): Promise<AuthResponse> {
  let bodyData: Partial<RegisterUserPayload>;
  if (typeof payload === "string") {
    bodyData = { name: payload, email, password, role };
  } else {
    bodyData = payload;
  }

  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyData)
  });
  if (!res.ok) {
    throw await parseApiError(res, 'Failed to register');
  }
  return res.json();
}

export async function oauthLogin(name: string, email: string, provider = "GOOGLE", providerId?: string, role = "CUSTOMER"): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/auth/oauth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      name, 
      email, 
      provider, 
      providerId: providerId || `sub_${Date.now()}`,
      role 
    })
  });
  if (!res.ok) {
    throw await parseApiError(res, 'Failed to authenticate via OAuth');
  }
  return res.json();
}
