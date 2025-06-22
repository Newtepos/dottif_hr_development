import { useNavigate } from "react-router-dom";
import { useStore } from "@/store";
import { logout } from "@/utils/auth";
import { Button } from "@/components/ui/button";
import type { UserDetails } from "@/types/auth";

const Main = () => {
  const navigate = useNavigate();
  const { userDetails } = useStore();
  const { name } = userDetails as UserDetails;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="main-container p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold">Welcome to the Main Page</h1>
          <p className="text-lg text-gray-600">Hello, {name}!</p>
        </div>
        <Button 
          onClick={handleLogout}
          className="bg-red-500 hover:bg-red-600 text-white"
        >
          Logout
        </Button>
      </div>
      <p className="text-gray-700">This is your main application page after login.</p>
    </div>
  );
};

export default Main; 