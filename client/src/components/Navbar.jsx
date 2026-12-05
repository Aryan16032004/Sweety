import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const isDoctor = user?.role === 'doctor';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <Link to={isDoctor ? '/doctor' : '/'} className="brand">
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <span>Sweety</span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            {isDoctor ? (
              <NavLink
                to="/doctor"
                className={({ isActive }) =>
                  isActive ? 'nav-link active' : 'nav-link'
                }
              >
                Patient Reports
              </NavLink>
            ) : (
              <>
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    isActive ? 'nav-link active' : 'nav-link'
                  }
                >
                  Dashboard
                </NavLink>
                <NavLink
                  to="/reports"
                  className={({ isActive }) =>
                    isActive ? 'nav-link active' : 'nav-link'
                  }
                >
                  Reports
                </NavLink>
              </>
            )}
          </nav>
        </div>

        <div className="navbar-right">
          {user && (
            <div className="user-meta">
              <span className="user-greeting">{user.name}</span>
              <span className={`role-badge role-${user.role || 'patient'}`}>
                {user.role === 'doctor' ? 'Doctor' : 'Patient'}
              </span>
            </div>
          )}
          <button type="button" className="btn btn-secondary" onClick={logout}>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
