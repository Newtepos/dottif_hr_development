import { create } from "zustand";
import type { UserDetails } from "@/types/auth";

type State = {
    userDetails: UserDetails | null;
    isAuthenticated: boolean;
}

type Action = {
    setUserDetails: (userDetails: UserDetails) => void;
    setIsAuthenticated: (isAuthenticated: boolean) => void;
    logout: () => void;
}

export const useStore = create<State & Action>((set) => ({
    userDetails: null,
    isAuthenticated: false,
    setUserDetails: (userDetails: UserDetails) => set({ userDetails }),
    setIsAuthenticated: (isAuthenticated: boolean) => set({ isAuthenticated }),
    logout: () => set({ userDetails: null, isAuthenticated: false }),
}))