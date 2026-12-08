import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import type { DateRange, Matcher } from "react-day-picker";
import { useEffect } from "react";

interface SelectCalendarProps {
    value?: DateRange | undefined;
    onChange?: (value: DateRange | undefined) => void;
    isError?: boolean;
    className?: string;
    /** Days that cannot be picked, e.g. weekends and public holidays. */
    disabled?: Matcher | Matcher[];
}

const SelectCalendar = ({ value, onChange, isError, className, disabled }: SelectCalendarProps) => {
    const [dateRange, setDateRange] = useState<DateRange | undefined>(value);

    useEffect(() => {
        setDateRange(value);
    }, [value]);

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
                <Button variant="outline" className={`w-full text-xs ${isError ? 'border-red-500' : ''} ${className}`}>
                    {formatDateRange(dateRange)}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                    mode="range"
                    selected={dateRange}
                    onSelect={handleSelect}
                    numberOfMonths={1}
                    disabled={disabled}
                    defaultMonth={dateRange?.from}
                />
            </PopoverContent>
        </Popover>
    )
}

export default SelectCalendar;