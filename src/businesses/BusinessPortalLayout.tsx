import { Suspense, lazy } from "react";
import { Link, Outlet } from "react-router-dom";
import { AccountChip } from "../academy/AccountChip";
import { AccountProvider, useAccount } from "../academy/account";

const ClerkBridge = lazy(() => import("../academy/clerk"));

function BusinessIdentity() {
  const account = useAccount();
  return account.signedIn ? (
    <AccountChip tone="light" />
  ) : (
    <Link className="business-portal-signin" to="/businesses/sign-in">
      Sign in
    </Link>
  );
}

export default function BusinessPortalLayout() {
  return (
    <AccountProvider>
      <Suspense fallback={null}>
        <ClerkBridge redirectUrl="/businesses" />
      </Suspense>
      <div className="business-portal">
        <header className="business-portal-topbar">
          <Link className="business-portal-wordmark" to="/businesses">
            <strong>Menengai</strong>
            <span>Business directory</span>
          </Link>
          <nav aria-label="Business directory">
            <Link to="/businesses">Directory</Link>
            <Link to="/businesses/manage">My listings</Link>
          </nav>
          <BusinessIdentity />
        </header>
        <Outlet />
      </div>
    </AccountProvider>
  );
}
