"use client";

// Kept in its own file so the charting library (the biggest download in the app) loads only when
// the dashboard needs it, and never for the other pages.
import { Area, AreaChart, Bar, BarChart, Line, LineChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compact, money } from "@/lib/format";

export function MonthlyChart({ data }: { data: { month: string; Income: number; Spent: number }[] }) {
  return (
    <ResponsiveContainer>
      <BarChart data={data} barGap={2} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: "var(--muted)" }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: "var(--muted)" }} width={44} tickFormatter={compact} />
        <Tooltip cursor={{ fill: "var(--row-hover)" }} formatter={(v) => money(Number(v))} />
        <Legend wrapperStyle={{ paddingTop: 14 }} />
        <Bar isAnimationActive={false} dataKey="Income" fill="var(--chart-in)" radius={[3, 3, 0, 0]} />
        <Bar isAnimationActive={false} dataKey="Spent" fill="var(--chart-out)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendChart({ data, name = "Net worth" }: { data: { label: string; value: number }[]; name?: string }) {
  return (
    <ResponsiveContainer>
      <AreaChart data={data}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: "var(--muted)" }} minTickGap={24} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: "var(--muted)" }} width={48} tickFormatter={compact} domain={["auto", "auto"]} />
        <Tooltip cursor={{ fill: "var(--row-hover)" }} formatter={(v) => money(Number(v))} />
        <Area isAnimationActive={false} type="monotone" dataKey="value" name={name} stroke="var(--chart-out)" fill="var(--chart-wash)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function IncomeSwingChart({ data }: { data: { month: string; Income: number; Spent: number }[] }) {
  return (
    <ResponsiveContainer>
      <LineChart data={data}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: "var(--muted)" }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: "var(--muted)" }} width={44} tickFormatter={compact} />
        <Tooltip cursor={{ fill: "var(--row-hover)" }} formatter={(v) => money(Number(v))} />
        <Legend wrapperStyle={{ paddingTop: 14 }} />
        <Line isAnimationActive={false} type="monotone" dataKey="Income" stroke="var(--chart-in)" strokeWidth={2} dot />
        <Line isAnimationActive={false} type="monotone" dataKey="Spent" stroke="var(--chart-out)" strokeWidth={2} dot />
      </LineChart>
    </ResponsiveContainer>
  );
}
