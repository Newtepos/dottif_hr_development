import type { UserDetails } from "@/types/auth";
import axiosInstance from "./axios";
import { jwtDecode } from "jwt-decode";
import { useStore } from "@/store";

type DecodedToken = {
    userId: string;
    name: string;
    email: string;
    exp: number; // expiration timestamp
}

// Cookie utilities
export const setCookie = (name: string, value: string, days: number = 7) => {
    const expires = new Date();
    expires.setTime(expires.getTime() + (days * 24 * 60 * 60 * 1000));
    document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/`;
};

export const getCookie = (name: string): string | null => {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1, c.length);
        if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return null;
};

export const deleteCookie = (name: string) => {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
};

// Check if token is expired
export const isTokenExpired = (token: string): boolean => {
    try {
        const decodedToken: DecodedToken = jwtDecode(token);
        const currentTime = Date.now() / 1000;
        return decodedToken.exp < currentTime;
    } catch (error) {
        return true; // If decoding fails, consider token expired
    }
};

// Get user details from token
export const getUserDetailsFromToken = (token: string): UserDetails | null => {
    try {
        if (isTokenExpired(token)) {
            return null;
        }
        
        const decodedToken: DecodedToken = jwtDecode(token);
        return {
            userId: decodedToken.userId,
            name: decodedToken.name,
            email: decodedToken.email,
        };
    } catch (error) {
        return null;
    }
};

// Initialize auth state from cookies
export const initializeAuthFromCookies = () => {
    const token = getCookie('token');
    const { setUserDetails, setIsAuthenticated, logout } = useStore.getState();
    
    if (token) {
        const userDetails = getUserDetailsFromToken(token);
        if (userDetails) {
            setUserDetails(userDetails);
            setIsAuthenticated(true);
            return true;
        } else {
            // Token is expired or invalid, clean up
            deleteCookie('token');
            logout();
            return false;
        }
    } else {
        logout();
        return false;
    }
};

// Check if user is authenticated
export const isAuthenticated = (): boolean => {
    const token = getCookie('token');
    return token ? !isTokenExpired(token) : false;
};

// Login function
export const login = async (email: string, password: string) => {
    const response = await axiosInstance.post('/login', { email, password });
    const { token } = response.data;
    
    // Validate token before proceeding
    const userDetails = getUserDetailsFromToken(token);
    if (!userDetails) {
        throw new Error('Invalid token received from server');
    }
    
    // Save token to cookies
    setCookie('token', token, 7); // Save for 7 days
    
    // Update store
    const { setUserDetails, setIsAuthenticated } = useStore.getState();
    setUserDetails(userDetails);
    setIsAuthenticated(true);
};

// Logout function
export const logout = () => {
    deleteCookie('token');
    const { logout: storeLogout } = useStore.getState();
    storeLogout();
};