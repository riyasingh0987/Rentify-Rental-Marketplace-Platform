export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });

  if (response.status === 204) return undefined as T;

  const payload: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "object" &&
      payload.error !== null &&
      "message" in payload.error &&
      typeof payload.error.message === "string"
        ? payload.error.message
        : "The request could not be completed.";
    throw new ApiRequestError(message, response.status);
  }
  return payload as T;
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "member" | "admin";
};

export type ProductRecord = {
  _id: string;
  title: string;
  description: string;
  category: string;
  brand?: string;
  condition: string;
  pricePerDay: number;
  securityDeposit: number;
  minDays: number;
  maxDays: number;
  city: string;
  neighborhood: string;
  imageUrl?: string;
  status: "pending_review" | "active" | "paused" | "rejected";
  owner?: PersonRecord | string;
};

export type PersonRecord = {
  _id: string;
  name: string;
  email?: string;
  role?: "member" | "admin";
  isActive?: boolean;
};

export type BookingRecord = {
  _id: string;
  startDate: string;
  endDate: string;
  rentalDays: number;
  rentalTotal: number;
  depositAmount: number;
  status: "pending" | "approved" | "rejected" | "active" | "completed" | "cancelled";
  product: ProductRecord | string;
  renter?: PersonRecord | string;
  owner?: PersonRecord | string;
};

export function personName(person?: PersonRecord | string) {
  return typeof person === "string" ? "Rentify member" : person?.name ?? "Rentify member";
}

export type ProductSummary = Pick<
  ProductRecord,
  "_id" | "title" | "category" | "city" | "neighborhood" | "imageUrl"
>;

export function productRecord(product: ProductRecord | string): ProductSummary {
  return typeof product === "string"
    ? {
        _id: "",
        title: "Listing unavailable",
        category: "",
        city: "",
        neighborhood: "",
      }
    : product;
}

export function formatMoney(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}
