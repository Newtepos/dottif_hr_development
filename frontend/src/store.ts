import { create } from "zustand";
import type { User } from "@/types/auth";

/** loading = still asking the API who is signed in (on page load). */
type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

type State = {
    user: User | null;
    status: AuthStatus;
}

type Action = {
    setUser: (user: User) => void;
    logout: () => void;
}

export const useStore = create<State & Action>((set) => ({
    user: null,
    status: 'loading',
    setUser: (user: User) => set({ user, status: 'authenticated' }),
    logout: () => set({ user: null, status: 'anonymous' }),
}))
