import { useEffect, useState } from "react";
import AdminDashboard from "./screens/AdminDashboard";
import AuthScreen from "./screens/AuthScreen";
import { getCurrentUser, logout, type AuthUser } from "./api/authApi";

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;
    getCurrentUser().catch(() => null).then((currentUser) => {
      if (!active) return;
      setUser(currentUser);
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

  const handleLogin = (authenticatedUser: AuthUser) => setUser(authenticatedUser);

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
      <AuthScreen onAuthenticated={handleLogin} />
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

  return <AdminDashboard user={user} onLogout={() => void handleLogout()} onUserUpdated={setUser} />;
}
