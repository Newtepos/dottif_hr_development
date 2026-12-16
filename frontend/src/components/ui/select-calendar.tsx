import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import type { DateRange, Matcher } from "react-day-picker";
import { useEffect } from "react";
import { enGB, th } from "react-day-picker/locale";
import { dateLocale, useT } from "@/i18n";
import { formatLocalDate } from "@/utils/format";

interface SelectCalendarProps {
    value?: DateRange | undefined;
    onChange?: (value: DateRange | undefined) => void;
    isError?: boolean;
    className?: string;
    /** Days that cannot be picked, e.g. weekends and public holidays. */
    disabled?: Matcher | Matcher[];
}

const SelectCalendar = ({ value, onChange, isError, className, disabled }: SelectCalendarProps) => {
    const { t, lang } = useT();
    const [dateRange, setDateRange] = useState<DateRange | undefined>(value);

    useEffect(() => {
        setDateRange(value);
    }, [value]);

    const handleSelect = (range: DateRange | undefined) => {
        setDateRange(range);
        onChange?.(range);
    };

    const formatDateRange = (range: DateRange | undefined) => {
        if (!range?.from) return t('req.selectRange');
        if (!range.to) return formatLocalDate(range.from);
        return `${formatLocalDate(range.from)} - ${formatLocalDate(range.to)}`;
    };

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="outline" className={`w-full h-auto min-h-9 py-2 text-sm font-normal justify-start text-left whitespace-normal ${isError ? 'border-red-500' : ''} ${className}`}>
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
                    locale={lang === 'th' ? th : enGB}
                    weekStartsOn={1}
                    formatters={{
                        // Month and year in the chosen language (Thai shows the Buddhist year, พ.ศ.)
                        formatCaption: (month) => month.toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' }),
                    }}
                />
            </PopoverContent>
        </Popover>
    )
}

export default SelectCalendar;