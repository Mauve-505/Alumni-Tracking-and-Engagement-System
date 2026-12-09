import { useEffect } from 'react';
import './phase3register.css';
import { useNavigate } from 'react-router-dom';

function App() {
    const navigate = useNavigate();

    // Registration is finished; forget the temporary sign-up info
    useEffect(() => {
        try {
            sessionStorage.removeItem('wmsu_register');
            sessionStorage.removeItem('wmsu_token');
        } catch {
            // ignore
        }
    }, []);

    return (
        <div className="App">
            <div className="authentication">
                <h2>AlumLink &middot; Pending Verification</h2>
                <p>
                    Thank you for registering! An administrator will review your graduation
                    certificate. You can log in now to complete your profile; administrator
                    features unlock only after verification.
                </p>
                <a>Return to <button type="button" onClick={() => navigate('/login')}>
                Login
              </button> page</a>
            </div>
        </div>
    );
}
export default App;