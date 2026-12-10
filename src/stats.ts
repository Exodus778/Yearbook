import Papa from "papaparse";
import type { Stats } from "./types";

const aliases = {
  date: [
    "date",
    "created at",
    "created_at",
    "timestamp",
    "time",
    "order date",
    "sale date",
    "paid at",
  ],
  amount: [
    "net sales",
    "gross sales",
    "sales amount",
    "payment amount",
    "sale amount",
    "total amount",
    "order total",
    "line total",
    "sales total",
    "amount",
    "total",
    "revenue",
    "net",
    "gross",
    "price",
    "unit price",
  ],
  product: ["product", "item", "product name", "title", "name", "description"],
  currency: ["currency", "currency code"],
};
const norm = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[ _-]+/g, " ");
function field(headers: string[], keys: string[]) {
  return keys
    .map((key) => headers.find((h) => norm(h) === key))
    .find((h): h is string => Boolean(h));
}
const monthName = (d: Date) =>
  d.toLocaleString("en", { month: "long", timeZone: "UTC" });

export function calculateStats(csv: string): Stats {
  if (new Blob([csv]).size > 5 * 1024 * 1024)
    throw new Error("That file is over 5 MB. Please choose a smaller CSV.");
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  if (parsed.errors.length)
    throw new Error(
      "We could not read this CSV cleanly. Please check that it is a comma-separated file with a header row.",
    );
  const rows = parsed.data;
  if (!rows.length || rows.length > 50000)
    throw new Error(
      rows.length
        ? "This file has more than 50,000 rows. Export a smaller date range and try again."
        : "This CSV appears to be empty.",
    );
  const headers = Object.keys(rows[0] ?? {});
  const dateKey = field(headers, aliases.date),
    amountKey = field(headers, aliases.amount);
  if (!dateKey || !amountKey)
    throw new Error(
      "We need a date column and a sales amount column. Common names like “Date”, “Created at”, “Total” or “Revenue” work.",
    );
  const productKey = field(headers, aliases.product),
    currencyKey = field(headers, aliases.currency);
  const monthTotals = new Map<
    string,
    { revenue: number; orders: number; date: Date }
  >();
  const productTotals = new Map<string, number>(),
    dayTotals = new Map<string, number>();
  let revenue = 0,
    valid = 0,
    currency = "USD";
  for (const row of rows) {
    const amount = Number(
      String(row[amountKey] ?? "").replace(/[,$£€₦\s]/g, ""),
    );
    const date = new Date(row[dateKey] ?? "");
    if (
      !Number.isFinite(amount) ||
      !Number.isFinite(date.getTime()) ||
      amount < 0
    )
      continue;
    valid++;
    revenue += amount;
    if (currencyKey && row[currencyKey])
      currency = row[currencyKey].trim().toUpperCase();
    const ym = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const m = monthTotals.get(ym) ?? { revenue: 0, orders: 0, date };
    m.revenue += amount;
    m.orders++;
    monthTotals.set(ym, m);
    const product = (row[productKey ?? ""] || "Unlabelled").trim().slice(0, 80);
    productTotals.set(product, (productTotals.get(product) ?? 0) + amount);
    const day = date.toLocaleDateString("en", {
      weekday: "long",
      timeZone: "UTC",
    });
    dayTotals.set(day, (dayTotals.get(day) ?? 0) + 1);
  }
  if (!valid)
    throw new Error(
      "No usable sales rows found. Check the date and amount values.",
    );
  const months = [...monthTotals.values()]
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map((m) => ({
      label: monthName(m.date),
      revenue: round(m.revenue),
      orders: m.orders,
    }));
  const best = months.reduce((a, b) => (b.revenue > a.revenue ? b : a));
  const top = [...productTotals.entries()].sort((a, b) => b[1] - a[1])[0];
  const busiest = [...dayTotals.entries()].sort((a, b) => b[1] - a[1])[0];
  const growth =
    months.length > 1
      ? ((months.at(-1)!.revenue - months[0].revenue) /
          Math.max(months[0].revenue, 0.01)) *
        100
      : 0;
  const peakShare = best.revenue / revenue;
  const pattern =
    months.length < 3
      ? "A compact snapshot: there is already a clear beginning to build on."
      : peakShare > 0.3
        ? `${best.label} carried an unusually big share of the year.`
        : busiest[1] / valid > 0.23
          ? `${busiest[0]} quietly became your most dependable day.`
          : "Your momentum was spread across the calendar, not carried by one lucky spike.";
  const personality =
    growth > 35
      ? "The Momentum Maker"
      : peakShare > 0.3
        ? "The Big-Moment Builder"
        : valid > 300
          ? "The Steady Operator"
          : "The Thoughtful Creator";
  return {
    revenue: round(revenue),
    currency,
    orderCount: valid,
    activeMonths: months.length,
    averageOrderValue: round(revenue / valid),
    bestMonth: { label: best.label, revenue: best.revenue },
    topProduct: { label: top[0], revenue: round(top[1]) },
    busiestDay: { label: busiest[0], orders: busiest[1] },
    growthMoment: {
      label: months.at(-1)!.label,
      changePct: Math.round(growth),
    },
    pattern,
    personality,
    months,
  };
}
function round(n: number) {
  return Math.round(n * 100) / 100;
}
