import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BriefcaseBusiness,
  ClipboardCheck,
  MessageSquare,
  Users,
} from "lucide-react";
import { PageMeta } from "../components/ui";
import ReviewQueuePage from "./ReviewQueue";
import LearnerProgressPage from "./LearnerProgress";
import EnquiriesPage from "./Enquiries";
import BusinessReviewPage from "./BusinessReview";
import "../academy.css";

const SECTIONS = [
  {
    id: "applications",
    label: "Applications",
    icon: ClipboardCheck,
    page: <ReviewQueuePage />,
  },
  {
    id: "learners",
    label: "Learners",
    icon: Users,
    page: <LearnerProgressPage />,
  },
  {
    id: "enquiries",
    label: "Enquiries",
    icon: MessageSquare,
    page: <EnquiriesPage />,
  },
  {
    id: "businesses",
    label: "Businesses",
    icon: BriefcaseBusiness,
    page: <BusinessReviewPage />,
  },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

export function AdminDashboardView({
  section,
  children,
}: {
  section: SectionId;
  children: ReactNode;
}) {
  return (
    <div className="admin-dashboard">
      <section className="admin-dashboard-head">
        <div className="container">
          <p className="academy-eyebrow">Club desk</p>
          <h1 className="academy-h1">Admin dashboard</h1>
          <p className="academy-lede">
            Review membership applications, follow learner progress, read
            website enquiries and approve business listings from one place.
          </p>
          <nav className="admin-dashboard-tabs" aria-label="Admin functions">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  className={section === item.id ? "active" : ""}
                  to={`/membership/admin?section=${item.id}`}
                  aria-current={section === item.id ? "page" : undefined}
                  key={item.id}
                >
                  <Icon size={17} aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </section>
      <div className="admin-dashboard-embedded">{children}</div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [params] = useSearchParams();
  const requested = params.get("section");
  const selected =
    SECTIONS.find((section) => section.id === requested) ?? SECTIONS[0];
  return (
    <>
      <PageMeta
        title="Admin dashboard"
        description="Manage Menengai Academy applications, learners, enquiries and business listings."
        robots="noindex"
      />
      <AdminDashboardView section={selected.id}>
        {selected.page}
      </AdminDashboardView>
    </>
  );
}
