"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPrice } from "@/lib/menu";

export type DailySales = {
  date: string;
  revenueInSen: number;
  paidOrders: number;
};

function shortDate(date: string) {
  return date.slice(8, 10) + "/" + date.slice(5, 7);
}

export default function SalesChart({ data }: { data: DailySales[] }) {
  return (
    <div className="min-w-0">
      <div className="h-64 w-full sm:h-80">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={100}>
          <BarChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              minTickGap={18}
              interval="preserveStartEnd"
            />
            <YAxis
              width={66}
              tickFormatter={(value: number) => "RM " + Math.round(value / 100)}
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              domain={[0, "auto"]}
              allowDecimals={false}
            />
            <Tooltip
              labelFormatter={(value) => shortDate(String(value))}
              formatter={(value) => typeof value === "number" ? formatPrice(value) : String(value ?? "")}
              contentStyle={{
                borderRadius: "12px",
                backgroundColor: "var(--card)",
                borderColor: "var(--border)",
                color: "var(--foreground)",
              }}
              labelStyle={{ color: "var(--foreground)" }}
              itemStyle={{ color: "var(--foreground)" }}
              cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            />
            <Bar
              dataKey="revenueInSen"
              name="Verified sales"
              fill="var(--primary)"
              radius={[5, 5, 0, 0]}
              maxBarSize={42}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-3 rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          View daily sales as a table
        </summary>
        <div className="mt-3 max-h-72 overflow-y-auto">
          <table className="w-full table-fixed text-sm">
            <caption className="sr-only">Daily verified sales and paid orders</caption>
            <thead className="sticky top-0 bg-card">
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="py-2 text-left font-medium">Date</th>
                <th scope="col" className="py-2 text-right font-medium">Sales</th>
                <th scope="col" className="py-2 text-right font-medium">Orders</th>
              </tr>
            </thead>
            <tbody>
              {data.map((day) => (
                <tr key={day.date} className="border-b border-border last:border-0">
                  <th scope="row" className="py-2 text-left font-normal">{shortDate(day.date)}</th>
                  <td className="py-2 text-right tabular-nums">{formatPrice(day.revenueInSen)}</td>
                  <td className="py-2 text-right tabular-nums">{day.paidOrders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
