import loginBackground from '../assets/login-background.png';
import RequestForm from '../components/RequestForm';

const RequestMangement = () => {
    return (
    <div className="login-container bg-cover bg-center bg-no-repeat flex-1 flex items-center justify-center px-[84px] py-[84px]" style={{ backgroundImage: `url(${loginBackground})` }}>
        <RequestForm />
    </div>
    )
}

export default RequestMangement;