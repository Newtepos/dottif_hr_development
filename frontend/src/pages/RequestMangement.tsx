import loginBackground from '../assets/login-background.png';
import RequestForm from '../components/request-form';

const RequestMangement = () => {
    return (
    <div className="login-container bg-cover bg-center bg-no-repeat h-full flex items-center justify-center px-[84px] py-[84px]" style={{ backgroundImage: `url(${loginBackground})` }}>
        <RequestForm />
    </div>
    )
}

export default RequestMangement;