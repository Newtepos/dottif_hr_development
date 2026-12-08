import axios from 'axios';
import { useStore } from '../store';

// Same origin in dev (Vite proxy) and production (NestJS serves the app).
// The session cookie is httpOnly and is sent by the browser automatically.
const axiosInstance = axios.create({
    baseURL: '/api',
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});

// A 401 on any normal request means the session ended (expired or account deactivated).
axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        const url: string = error.config?.url ?? '';
        const isAuthCall = url.startsWith('/auth/me') || url.startsWith('/auth/login');
        if (error.response?.status === 401 && !isAuthCall) {
            useStore.getState().logout();
            if (window.location.pathname !== '/login') window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default axiosInstance;
