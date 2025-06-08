import loginBackground from '../assets/login-background.png';
import loginMain from '../assets/login-main.png';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import logo from '../assets/logo.avif';

const Login = () => {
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
                <div>Sign in</div>
                <Input type="email" placeholder="Please enter your email" />
                <Input type="password" placeholder="Please enter your password" />
                <Button>Login</Button>
            </div>
        </div>
    </div>
  );
};

export default Login; 