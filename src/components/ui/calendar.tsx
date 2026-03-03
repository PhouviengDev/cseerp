"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, CaptionProps, useNavigation } from "react-day-picker"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

type CalendarView = "days" | "months" | "years"

interface CalendarContextValue {
  view: CalendarView;
  setView: (view: CalendarView) => void;
  displayMonth: Date;
  setDisplayMonth: (month: Date) => void;
  yearRangeStart: number;
  setYearRangeStart: (year: number) => void;
}

const CalendarContext = React.createContext<CalendarContextValue | null>(null)

function CustomCaption({ displayMonth }: CaptionProps) {
  const { goToMonth, previousMonth, nextMonth } = useNavigation()
  const ctx = React.useContext(CalendarContext)
  if (!ctx) return null

  return (
    <div className="flex justify-center pt-1 relative items-center">
      <button
        type="button"
        onClick={() => previousMonth && goToMonth(previousMonth)}
        disabled={!previousMonth}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 absolute left-1"
        )}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => {
          ctx.setDisplayMonth(displayMonth)
          ctx.setView("months")
        }}
        className="text-sm font-medium hover:bg-accent hover:text-accent-foreground rounded-md px-2 py-1 transition-colors cursor-pointer"
      >
        {MONTHS_FULL[displayMonth.getMonth()]} {displayMonth.getFullYear()}
      </button>
      <button
        type="button"
        onClick={() => nextMonth && goToMonth(nextMonth)}
        disabled={!nextMonth}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 absolute right-1"
        )}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}

function MonthPicker({ currentMonth, onSelect, onYearClick }: {
  currentMonth: Date;
  onSelect: (month: number) => void;
  onYearClick: () => void;
}) {
  const year = currentMonth.getFullYear()
  const selectedMonth = currentMonth.getMonth()

  return (
    <div className="p-3">
      <div className="flex justify-center pt-1 relative items-center mb-4">
        <button
          type="button"
          onClick={onYearClick}
          className="text-sm font-medium hover:bg-accent hover:text-accent-foreground rounded-md px-2 py-1 transition-colors cursor-pointer"
        >
          {year}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {MONTHS.map((month, index) => (
          <button
            key={month}
            type="button"
            onClick={() => onSelect(index)}
            className={cn(
              "h-9 rounded-md text-sm font-normal transition-colors",
              "hover:bg-accent hover:text-accent-foreground",
              index === selectedMonth
                ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                : "text-foreground"
            )}
          >
            {month}
          </button>
        ))}
      </div>
    </div>
  )
}

function YearPicker({ currentYear, rangeStart, onSelect, onRangeChange }: {
  currentYear: number;
  rangeStart: number;
  onSelect: (year: number) => void;
  onRangeChange: (start: number) => void;
}) {
  const years = Array.from({ length: 12 }, (_, i) => rangeStart + i)

  return (
    <div className="p-3">
      <div className="flex justify-center pt-1 relative items-center mb-4">
        <button
          type="button"
          onClick={() => onRangeChange(rangeStart - 12)}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 absolute left-1"
          )}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-medium">
          {rangeStart} – {rangeStart + 11}
        </span>
        <button
          type="button"
          onClick={() => onRangeChange(rangeStart + 12)}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 absolute right-1"
          )}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {years.map((year) => (
          <button
            key={year}
            type="button"
            onClick={() => onSelect(year)}
            className={cn(
              "h-9 rounded-md text-sm font-normal transition-colors",
              "hover:bg-accent hover:text-accent-foreground",
              year === currentYear
                ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                : "text-foreground"
            )}
          >
            {year}
          </button>
        ))}
      </div>
    </div>
  )
}

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  month: controlledMonth,
  defaultMonth,
  onMonthChange,
  ...props
}: CalendarProps) {
  const [view, setView] = React.useState<CalendarView>("days")
  const [internalMonth, setInternalMonth] = React.useState<Date>(
    controlledMonth || defaultMonth || new Date()
  )
  const [yearRangeStart, setYearRangeStart] = React.useState(
    Math.floor((controlledMonth || defaultMonth || new Date()).getFullYear() / 12) * 12
  )

  const displayMonth = controlledMonth || internalMonth

  const setDisplayMonth = React.useCallback((date: Date) => {
    setInternalMonth(date)
    onMonthChange?.(date)
  }, [onMonthChange])

  const handleMonthSelect = (monthIndex: number) => {
    const newDate = new Date(displayMonth)
    newDate.setMonth(monthIndex)
    setDisplayMonth(newDate)
    setView("days")
  }

  const handleYearSelect = (year: number) => {
    const newDate = new Date(displayMonth)
    newDate.setFullYear(year)
    setDisplayMonth(newDate)
    setView("months")
  }

  const ctxValue: CalendarContextValue = {
    view,
    setView,
    displayMonth,
    setDisplayMonth,
    yearRangeStart,
    setYearRangeStart,
  }

  return (
    <CalendarContext.Provider value={ctxValue}>
      {view === "days" && (
        <DayPicker
          showOutsideDays={showOutsideDays}
          className={cn("p-3", className)}
          month={displayMonth}
          onMonthChange={setDisplayMonth}
          classNames={{
            months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
            month: "space-y-4",
            caption: "flex justify-center pt-1 relative items-center",
            caption_label: "text-sm font-medium",
            nav: "space-x-1 flex items-center",
            nav_button: cn(
              buttonVariants({ variant: "outline" }),
              "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
            ),
            nav_button_previous: "absolute left-1",
            nav_button_next: "absolute right-1",
            table: "w-full border-collapse space-y-1",
            head_row: "flex",
            head_cell:
              "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]",
            row: "flex w-full mt-2",
            cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
            day: cn(
              buttonVariants({ variant: "ghost" }),
              "h-9 w-9 p-0 font-normal aria-selected:opacity-100"
            ),
            day_range_end: "day-range-end",
            day_selected:
              "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
            day_today: "bg-accent text-accent-foreground",
            day_outside:
              "day-outside text-muted-foreground aria-selected:bg-accent/50 aria-selected:text-muted-foreground",
            day_disabled: "text-muted-foreground opacity-50",
            day_range_middle:
              "aria-selected:bg-accent aria-selected:text-accent-foreground",
            day_hidden: "invisible",
            ...classNames,
          }}
          components={{
            Caption: CustomCaption,
            IconLeft: ({ className: iconCn, ...iconProps }) => (
              <ChevronLeft className={cn("h-4 w-4", iconCn)} {...iconProps} />
            ),
            IconRight: ({ className: iconCn, ...iconProps }) => (
              <ChevronRight className={cn("h-4 w-4", iconCn)} {...iconProps} />
            ),
          }}
          {...props}
        />
      )}
      {view === "months" && (
        <MonthPicker
          currentMonth={displayMonth}
          onSelect={handleMonthSelect}
          onYearClick={() => {
            setYearRangeStart(Math.floor(displayMonth.getFullYear() / 12) * 12)
            setView("years")
          }}
        />
      )}
      {view === "years" && (
        <YearPicker
          currentYear={displayMonth.getFullYear()}
          rangeStart={yearRangeStart}
          onSelect={handleYearSelect}
          onRangeChange={setYearRangeStart}
        />
      )}
    </CalendarContext.Provider>
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
