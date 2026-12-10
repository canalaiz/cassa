import { googleLogout } from '@react-oauth/google';

interface GoogleLogoutProps {
  onLogout: () => void;
}

export default function GoogleLogout({ onLogout }: GoogleLogoutProps) {
  return (
    <button
      onClick={() => {
        googleLogout();
        onLogout();
      }}
      className="google-logout-btn"
    >
      Esci
    </button>
  );
}
