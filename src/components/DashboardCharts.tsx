"use client";

// Kept in its own file so the charting library (the biggest download in the app) loads only when
// the dashboard needs it, and never for the other pages.
import { Area, AreaChart, Bar, BarChart, Line, LineChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compact, money } from "@/lib/format";

export function MonthlyChart({ data }: { data: { month: string; Income: number; Spent: number }[] }) {
  return (
    <ResponsiveContainer>
      <BarChart data={data} barGap={3}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted)" }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted)" }} width={44} tickFormatter={compact} />
        <Tooltip cursor={{ fill: "var(--row-hover)" }} formatter={(v) => money(Number(v))} />
        <Legend wrapperStyle={{ paddingTop: 14 }} />
        <Bar isAnimationActive={false} dataKey="Income" fill="var(--chart-in)" radius={[3, 3, 0, 0]} maxBarSize={12} />
        <Bar isAnimationActive={false} dataKey="Spent" fill="var(--chart-out)" radius={[3, 3, 0, 0]} maxBarSize={12} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// A donut of the categories. The list next to it is its legend, with the amounts.
export function CategoryChart({ data }: { data: { name: string; color: string; value: number }[] }) {
  return (
    <ResponsiveContainer>
      <PieChart>
        <Pie isAnimationActive={false} data={data} dataKey="value" nameKey="name" innerRadius="74%" outerRadius="98%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none">
          {data.map((c) => (
            <Cell key={c.name} fill={c.color} />
          ))}
        </Pie>
        <Tooltip formatter={(v) => money(Number(v))} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function TrendChart({ data, name = "Net worth" }: { data: { label: string; value: number }[]; name?: string }) {
  return (
    <ResponsiveContainer>
      <AreaChart data={data}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted)" }} minTickGap={24} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted)" }} width={48} tickFormatter={compact} domain={["auto", "auto"]} />
        <Tooltip cursor={{ fill: "var(--row-hover)" }} formatter={(v) => money(Number(v))} />
        <Area isAnimationActive={false} type="monotone" dataKey="value" name={name} stroke="var(--chart-out)" fill="var(--chart-wash)" strokeWidth={1.75} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function IncomeSwingChart({ data }: { data: { month: string; Income: number; Spent: number }[] }) {
  return (
    <ResponsiveContainer>
      <LineChart data={data}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted)" }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted)" }} width={44} tickFormatter={compact} />
        <Tooltip cursor={{ fill: "var(--row-hover)" }} formatter={(v) => money(Number(v))} />
        <Legend wrapperStyle={{ paddingTop: 14 }} />
        <Line isAnimationActive={false} type="monotone" dataKey="Income" stroke="var(--chart-in)" strokeWidth={1.75} dot={{ r: 2.5 }} />
        <Line isAnimationActive={false} type="monotone" dataKey="Spent" stroke="var(--chart-out)" strokeWidth={1.75} dot={{ r: 2.5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
