import type { DateRange } from "react-day-picker";
import type { z } from "zod";

export type formItem = {
    name: string;
    label: string;
    value: string | number | boolean | DateRange | undefined | Date;
    type: 'date' | 'text' | 'textarea' | 'select' | 'radio' | 'file';
    menu?: { id: number, name: string }[];
    disabled?: boolean;
    isError?: boolean;
    canBeEmpty?: boolean;
    schema?: z.ZodType<any, any, any> & { _def: { typeName: string } };
}

export type LeaveType = {
    id: number;
    name: string;
}

export type LeaveTypeOptionResponse = {
    data: {
        message: string;
        leaveTypeList: LeaveType[];
    }
}