import { useEffect, useState } from "react";
import AdminDashboard from "./screens/AdminDashboard";
import AuthScreen from "./screens/AuthScreen";
import { getBootstrapStatus, getCurrentUser, logout, type AuthUser } from "./api/authApi";

type BootstrapStatus = {
  has_users: boolean;
  setup_required: boolean;
  can_bootstrap: boolean;
};

const emptyBootstrapStatus: BootstrapStatus = {
  has_users: false,
  setup_required: false,
  can_bootstrap: false,
};

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [bootstrapStatus, setBootstrapStatus] = useState(emptyBootstrapStatus);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      getCurrentUser().catch(() => null),
      getBootstrapStatus().catch(() => null),
    ]).then(([currentUser, status]) => {
      if (!active) return;
      setUser(currentUser);
      if (status) setBootstrapStatus(status);
    }).finally(() => {
      if (active) setCheckingSession(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const expireSession = () => setUser(null);
    window.addEventListener('beyou-auth-expired', expireSession);
    return () => window.removeEventListener('beyou-auth-expired', expireSession);
  }, []);

  const handleLogin = (authenticatedUser: AuthUser) => {
    setUser(authenticatedUser);
    setBootstrapStatus({ has_users: true, setup_required: false, can_bootstrap: false });
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // The local view should return to login if the server session is unavailable.
    }
    setUser(null);
  };

  if (checkingSession) {
    return <main className="auth-page"><div className="auth-loading" role="status">Memeriksa sesi…</div></main>;
  }

  if (!user) {
    return (
      <AuthScreen
        canBootstrap={bootstrapStatus.can_bootstrap}
        setupRequired={bootstrapStatus.setup_required}
        onAuthenticated={handleLogin}
      />
    );
  }

  if (user.role !== 'ADMIN') {
    return (
      <main className="auth-page">
        <section className="auth-card auth-denied">
          <span className="auth-eyebrow">AKSES DITOLAK</span>
          <h1>Web ini khusus Admin</h1>
          <p>Akun {user.username} terdaftar sebagai {user.role}. Gunakan aplikasi yang sesuai dengan role Anda.</p>
          <button className="auth-submit" type="button" onClick={() => void handleLogout()}>Keluar</button>
        </section>
      </main>
    );
  }

  return <AdminDashboard user={user} onLogout={() => void handleLogout()} />;
}
