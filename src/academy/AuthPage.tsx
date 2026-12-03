/**
 * Real sign-in and registration pages.
 *
 * These used to be Clerk's modal, a floating overlay that decides for itself
 * whether to mount. When it declined there was nothing to see: the button did
 * nothing, with no error on the page and nothing in the console. A page cannot
 * fail that quietly.
 *
 * Both live in one lazily-loaded chunk so Clerk stays off every other route.
 */

import {
  AuthenticateWithRedirectCallback,
  ClerkProvider,
  SignIn,
  SignUp,
} from "@clerk/react";
import { ArrowLeft, IdCard, ShieldCheck } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { PageMeta } from "../components/ui";
import {
  CLERK_AVAILABLE_HERE,
  CLERK_PUBLISHABLE_KEY,
  PRODUCTION_KEY_ON_LOCAL,
} from "./clerk-runtime";
import "../academy.css";

const PUBLISHABLE_KEY = CLERK_PUBLISHABLE_KEY;

const APPEARANCE = {
  variables: {
    colorPrimary: "#bd164b",
    colorText: "#222b31",
    colorTextSecondary: "#43536b",
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: "#222b31",
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif",
    borderRadius: "10px",
  },
  options: {
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
  },
} as const;

function Unavailable() {
  return (
    <p className="academy-notice info">
      {PRODUCTION_KEY_ON_LOCAL
        ? "Secure sign-in cannot run on localhost with the production Clerk key. Use the deployed site or configure a development Clerk key."
        : "Accounts are not switched on for this deployment. Ask the membership team for help with access."}
    </p>
  );
}

function AuthShell({
  title,
  lead,
  points,
  children,
  alternate,
}: {
  title: string;
  lead: string;
  points: { icon: React.ReactNode; text: string }[];
  children: React.ReactNode;
  alternate: React.ReactNode;
}) {
  const business = useLocation().pathname.startsWith("/businesses");
  return (
    <section className="academy-signin-page">
      <div className="container academy-signin-page-inner">
        <Link
          className="academy-signin-page-back"
          to={business ? "/businesses" : "/membership/academy"}
        >
          <ArrowLeft size={15} aria-hidden="true" />{" "}
          {business ? "Back to the business directory" : "Back to the course"}
        </Link>
        <h1>{title}</h1>
        <p>{lead}</p>
        <ul className="academy-auth-points">
          {points.map((point) => (
            <li key={point.text}>
              {point.icon}
              {point.text}
            </li>
          ))}
        </ul>
        {children}
        <p className="academy-hint">{alternate}</p>
      </div>
    </section>
  );
}

export function SignInPage() {
  const business = useLocation().pathname.startsWith("/businesses");
  const destination = business ? "/businesses/manage" : "/membership/academy";
  return (
    <>
      <PageMeta
        title={business ? "Business directory sign in" : "Sign in"}
        description={
          business
            ? "Sign in to create and manage Rotaract Club of Menengai business directory listings."
            : "Sign in to the Rotaract Club of Menengai membership academy."
        }
        robots="noindex"
      />
      <AuthShell
        title={
          business
            ? "Sign in to manage your business listings"
            : "Sign in to save your progress"
        }
        lead={
          business
            ? "Use your account to create and update business listings. Every listing and edit is reviewed by a club admin before it appears publicly."
            : "Your place in the course, your marked answers and your proposal are kept against your account, so you can stop and come back on any device."
        }
        points={[
          {
            icon: <ShieldCheck size={16} aria-hidden="true" />,
            text: business
              ? "Your listings are stored securely by the club"
              : "Marked on the club’s server, not in your browser",
          },
          {
            icon: <IdCard size={16} aria-hidden="true" />,
            text: business
              ? "Only approved listings appear in the public directory"
              : "Only the club’s membership team can see your answers",
          },
        ]}
        alternate={
          <>
            No account yet?{" "}
            <Link
              to={business ? "/businesses/register" : "/membership/register"}
            >
              Create one
            </Link>{" "}
            — it is free and takes a minute.
          </>
        }
      >
        {CLERK_AVAILABLE_HERE ? (
          <ClerkProvider
            publishableKey={PUBLISHABLE_KEY}
            appearance={APPEARANCE}
            signInFallbackRedirectUrl={destination}
            signUpFallbackRedirectUrl={destination}
          >
            <SignIn routing="hash" oauthFlow="redirect" />
          </ClerkProvider>
        ) : (
          <Unavailable />
        )}
      </AuthShell>
    </>
  );
}

export function SignUpPage() {
  const business = useLocation().pathname.startsWith("/businesses");
  const destination = business ? "/businesses/manage" : "/membership/academy";
  return (
    <>
      <PageMeta
        title={
          business
            ? "Create a business directory account"
            : "Create your academy account"
        }
        description={
          business
            ? "Create an account to submit and manage Rotaract Club of Menengai business directory listings."
            : "Register for the Rotaract Club of Menengai membership academy and track your progress through the course."
        }
        robots="noindex"
      />
      <AuthShell
        title={
          business ? "Create your business account" : "Create your account"
        }
        lead={
          business
            ? "Create an account to submit business listings. Club admins review every listing before publication."
            : "An account is what makes the course yours. Your place is saved, your answers are marked on the club’s server, and the membership team can see how far you have come."
        }
        points={[
          {
            icon: <ShieldCheck size={16} aria-hidden="true" />,
            text: "We ask for a name and an email address. Nothing else.",
          },
          {
            icon: <IdCard size={16} aria-hidden="true" />,
            text: business
              ? "Every listing requires admin approval"
              : "Finishing the course unlocks the joining steps",
          },
        ]}
        alternate={
          <>
            Already registered?{" "}
            <Link to={business ? "/businesses/sign-in" : "/membership/sign-in"}>
              Sign in instead
            </Link>
            .
          </>
        }
      >
        {CLERK_AVAILABLE_HERE ? (
          <ClerkProvider
            publishableKey={PUBLISHABLE_KEY}
            appearance={APPEARANCE}
            signInFallbackRedirectUrl={destination}
            signUpFallbackRedirectUrl={destination}
          >
            <SignUp routing="hash" oauthFlow="redirect" />
          </ClerkProvider>
        ) : (
          <Unavailable />
        )}
      </AuthShell>
    </>
  );
}

export function SsoCallbackPage() {
  const business = useLocation().pathname.startsWith("/businesses");
  const destination = business ? "/businesses/manage" : "/membership/academy";
  if (!CLERK_AVAILABLE_HERE) return <Unavailable />;
  return (
    <section className="academy-signin-page">
      <div className="container academy-signin-page-inner">
        <p className="academy-oauth-note" role="status">
          Completing sign-in…
        </p>
        <ClerkProvider publishableKey={PUBLISHABLE_KEY} appearance={APPEARANCE}>
          <AuthenticateWithRedirectCallback
            signInForceRedirectUrl={destination}
            signUpForceRedirectUrl={destination}
          />
        </ClerkProvider>
      </div>
    </section>
  );
}
