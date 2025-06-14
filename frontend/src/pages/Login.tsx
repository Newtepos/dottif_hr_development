import loginBackground from '../assets/login-background.png';
import loginMain from '../assets/login-main.png';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import logo from '../assets/logo.avif';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '@/utils/axios';

const Login = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState<string>(''); 
    const [password, setPassword] = useState<string>('');

    useEffect(() => {
        const isHasToken : boolean = document.cookie.includes('token');
        if (isHasToken) navigate('/main');
    }, [navigate]);

    const handleLogin: React.MouseEventHandler<HTMLButtonElement> = async (e) => {
        e.preventDefault();
        try {
            await axiosInstance.post('/login', { email, password });
            navigate('/main');
        } catch (error) {
            console.log(error);
        }
    }
    
  return (
    <div className="login-container bg-cover bg-center bg-no-repeat h-full flex items-center justify-center px-[84px] py-[84px]" style={{ backgroundImage: `url(${loginBackground})` }}>
        <div className="login-wrapper bg-white rounded-[12px] shadow-md w-[1180px] h-full flex">
            <div className="left-panel flex-1 rounded-l-[12px] bg-no-repeat bg-cover" style={{ backgroundImage: `url(${loginMain})` }}></div>
            <div className="right-panel w-[436px] rounded-r-[12px] bg-white px-[60px] pt-[140px]">
                <div className="logo-wrapper flex items-center gap-1">
                    <img className="w-[58px] h-[58px]" src={logo} alt="logo" />
                    <div className="flex flex-col">
                        <div className="tracking-[5px] text-2xl text-[#2F2F2F] leading-[28px]">DOTTIF</div>
                        <div className="tracking-[5px] text-2xl text-[#2F2F2F] leading-[28px]">INTERIOR</div>
                    </div>
                </div>
                <div className="separator border-t-2 border-[#919191] mt-[16px]"></div>
                <div className="text-2xl font-bold text-[#2F2F2F] mt-[41px]">Sign in</div>
                <div className="email-wrapper flex flex-col gap-2 mt-[20px]">
                    <div className="text-[#2F2F2F] text-[12px] font-bold">Email Account</div>
                    <Input type="email" placeholder="Please enter your email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="password-wrapper flex flex-col gap-2 mt-[18px]">
                    <div className="text-[#2F2F2F] text-[12px] font-bold">Password</div>
                    <Input type="password" placeholder="Please enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <div className="forgot-password text-[#59554D] text-[12px] mt-[10px] underline">Forgot Password?</div>
                <Button className="w-full mt-[30px] bg-[#F6F1E8] text-[#3F3A31] font-bold text-[16px] h-[50px] rounded-[12px] hover:text-white cursor-pointer" onClick={handleLogin}>Login</Button>
            </div>
        </div>
    </div>
  );
};

export default Login; 