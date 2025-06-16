import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import type { DateRange } from "react-day-picker";

interface SelectCalendarProps {
    value?: DateRange;
    onChange?: (value: DateRange | undefined) => void;
    isError?: boolean;
}

const SelectCalendar = ({ value, onChange, isError }: SelectCalendarProps) => {
    const [dateRange, setDateRange] = useState<DateRange | undefined>(value);

    const handleSelect = (range: DateRange | undefined) => {
        setDateRange(range);
        onChange?.(range);
    };

    const formatDateRange = (range: DateRange | undefined) => {
        if (!range?.from) return "Select date range";
        if (!range.to) return range.from.toLocaleDateString();
        return `${range.from.toLocaleDateString()} - ${range.to.toLocaleDateString()}`;
    };

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="outline" className={`w-full text-xs ${isError ? 'border-red-500' : ''}`}>
                    {formatDateRange(dateRange)}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                    mode="range"
                    selected={dateRange}
                    onSelect={handleSelect}
                    numberOfMonths={1}
                />
            </PopoverContent>
        </Popover>
    )
}

export default SelectCalendar;