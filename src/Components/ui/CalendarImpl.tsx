"use client";

/** Month calendar (react-day-picker). Loaded on demand when a date picker opens. */
import { DayPicker } from "react-day-picker";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

export default function Calendar({ selected, onSelect, startYear, endYear, defaultMonth }: {
  selected?: Date; onSelect: (d: Date | undefined) => void; startYear?: number; endYear?: number; defaultMonth?: Date;
}) {
  const now = new Date();
  return (
    <DayPicker
      mode="single"
      selected={selected}
      onSelect={onSelect}
      defaultMonth={selected ?? defaultMonth}
      captionLayout="dropdown"
      startMonth={new Date(startYear ?? now.getFullYear() - 5, 0)}
      endMonth={new Date(endYear ?? now.getFullYear() + 3, 11)}
      showOutsideDays
      weekStartsOn={1}
      components={{
        Chevron: ({ orientation }) => (orientation === "left" ? <ChevronLeft size={16} /> : orientation === "right" ? <ChevronRight size={16} /> : <ChevronDown size={14} />),
      }}
      classNames={{
        root: "lg-cal p-3 text-cream",
        months: "relative",
        month: "space-y-2",
        month_caption: "flex h-9 items-center justify-center",
        caption_label: "flex items-center gap-1 font-display text-sm tracking-wider uppercase",
        dropdowns: "flex items-center gap-2 font-cond text-sm tracking-wider uppercase",
        dropdown_root: "relative inline-flex items-center gap-1 border border-white/15 px-2 py-1 hover:border-gold",
        dropdown: "absolute inset-0 cursor-pointer opacity-0",
        nav: "absolute inset-x-0 top-0 flex h-9 items-center justify-between",
        button_previous: "grid h-8 w-8 place-items-center text-gold hover:bg-white/10 disabled:opacity-30",
        button_next: "grid h-8 w-8 place-items-center text-gold hover:bg-white/10 disabled:opacity-30",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "w-9 py-1 text-center font-cond text-[10px] tracking-[0.15em] text-cream/40 uppercase",
        week: "flex",
        day: "h-9 w-9 p-0 text-center text-sm",
        day_button: "h-9 w-9 cursor-pointer outline-none transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-gold",
        today: "font-bold text-gold",
        selected: "[&>button]:bg-crimson [&>button]:text-white [&>button]:hover:bg-crimson",
        outside: "text-cream/25",
        disabled: "opacity-30",
        hidden: "invisible",
      }}
    />
  );
}

export { Calendar };
