import loginBackground from '../assets/login-background.png';
import loginMain from '../assets/login-main.png';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import logo from '../assets/logo.avif';
import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiErrorMessage, login } from '@/utils/auth';
import { useStore } from '@/store';
import { useT } from '@/i18n';
import LanguageSwitch from '@/components/LanguageSwitch';

const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const redirectTo = (location.state as { from?: string } | null)?.from ?? '/main';
    const [email, setEmail] = useState<string>(''); 
    const [password, setPassword] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');
    const { status } = useStore();
    const { t } = useT();

    useEffect(() => {
        // Already signed in: go straight in
        if (status === 'authenticated') {
            navigate(redirectTo, { replace: true });
        }
    }, [navigate, status, redirectTo]);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        
        try {
            await login(email, password);
            navigate(redirectTo, { replace: true });
        } catch (error) {
            setError(apiErrorMessage(error, t('login.failed')));
        } finally {
            setIsLoading(false);
        }
    }
    
  return (
    <div className="login-container bg-cover bg-center bg-no-repeat min-h-full flex items-center justify-center px-4 py-6 sm:px-8 sm:py-10 lg:px-[84px]" style={{ backgroundImage: `url(${loginBackground})` }}>
        <div className="login-wrapper bg-white rounded-[12px] shadow-md w-full max-w-[440px] md:max-w-[1180px] md:min-h-[560px] lg:min-h-[640px] flex overflow-hidden">
            <div className="left-panel hidden md:block flex-1 min-w-0 bg-no-repeat bg-cover bg-center" style={{ backgroundImage: `url(${loginMain})` }}></div>
            <div className="right-panel relative w-full md:w-[400px] lg:w-[436px] shrink-0 bg-white px-6 py-10 sm:px-10 lg:px-[60px] flex flex-col justify-center">
                <LanguageSwitch className="absolute top-4 right-4" />
                <div className="logo-wrapper flex items-center gap-1">
                    <img className="w-[48px] h-[48px] sm:w-[58px] sm:h-[58px]" src={logo} alt="logo" />
                    <div className="flex flex-col">
                        <div className="tracking-[5px] text-xl sm:text-2xl text-[#2F2F2F] leading-[24px] sm:leading-[28px]">DOTTIF</div>
                        <div className="tracking-[5px] text-xl sm:text-2xl text-[#2F2F2F] leading-[24px] sm:leading-[28px]">INTERIOR</div>
                    </div>
                </div>
                <div className="separator border-t-2 border-[#919191] mt-[16px]"></div>
                <div className="text-2xl font-bold text-[#2F2F2F] mt-8 lg:mt-[41px]">{t('login.signIn')}</div>
                {error && (
                    <div className="error-message bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded mt-4">
                        {error}
                    </div>
                )}
                <form onSubmit={handleLogin}>
                <div className="email-wrapper flex flex-col gap-2 mt-[20px]">
                    <div className="text-[#2F2F2F] text-[12px] font-bold">{t('login.email')}</div>
                    <Input 
                        type="email"
                        autoComplete="username" 
                        placeholder={t('login.emailPlaceholder')}
                        value={email} 
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={isLoading}
                    />
                </div>
                <div className="password-wrapper flex flex-col gap-2 mt-[18px]">
                    <div className="text-[#2F2F2F] text-[12px] font-bold">{t('login.password')}</div>
                    <Input 
                        type="password"
                        autoComplete="current-password" 
                        placeholder={t('login.passwordPlaceholder')}
                        value={password} 
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isLoading}
                    />
                </div>
                <div className="forgot-password text-[#59554D] text-[12px] mt-[10px]">{t('login.forgot')}</div>
                <Button 
                    type="submit"
                    className="w-full mt-[30px] bg-[#F6F1E8] text-[#3F3A31] font-bold text-[16px] h-[50px] rounded-[12px] hover:text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" 
                    disabled={isLoading || !email || !password}
                >
                    {isLoading ? t('login.loggingIn') : t('login.login')}
                </Button>
                </form>
            </div>
        </div>
    </div>
  );
};

export default Login; 