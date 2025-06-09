import { useNavigate } from "react-router-dom";
import { useEffect } from "react";

const Main = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const isHasToken = document.cookie.includes('token');
    if (!isHasToken) navigate('/login');
  }, [navigate]);

  return (
    <div className="main-container">
      <h1>Welcome to the Main Page</h1>
      <p>This is your main application page after login.</p>
    </div>
  );
};

export default Main; 