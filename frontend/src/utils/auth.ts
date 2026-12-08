import type { User } from "@/types/auth";
import axiosInstance from "./axios";
import { useStore } from "@/store";

/**
 * The session lives in an httpOnly cookie set by the API, so JavaScript never
 * sees the token. The app asks GET /api/auth/me on load to know who is signed in.
 */
export const loadSession = async () => {
    try {
        const { data } = await axiosInstance.get<{ user: User }>('/auth/me');
        useStore.getState().setUser(data.user);
    } catch {
        useStore.getState().logout();
    }
};

export const login = async (email: string, password: string) => {
    const { data } = await axiosInstance.post<{ user: User }>('/auth/login', { email, password });
    useStore.getState().setUser(data.user);
    return data.user;
};

export const logout = async () => {
    try {
        await axiosInstance.post('/auth/logout');
    } finally {
        useStore.getState().logout();
    }
};

/** Pulls a readable message out of an API error. */
export const apiErrorMessage = (error: unknown, fallback = 'Something went wrong. Please try again.'): string => {
    const data = (error as { response?: { data?: { message?: unknown; errors?: { field: string; message: string }[] } } })
        ?.response?.data;
    if (data?.errors?.length) return data.errors.map((e) => (e.field ? `${e.field}: ${e.message}` : e.message)).join('. ');
    if (typeof data?.message === 'string') return data.message;
    if (Array.isArray(data?.message)) return data.message.join('. ');
    return fallback;
};
