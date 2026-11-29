"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Nav } from "@/components/nav";
import { useSession, ROLE_HOME } from "@/lib/client";

const ROLES = [
  {
    title: "Participants",
    body: "Log collections at Eleko Beach, earn BlueBank (BBC) rewards, and track your balance and history.",
  },
  {
    title: "Operators",
    body: "Review and verify submissions at your collection point, then ship verified material to partners.",
  },
  {
    title: "Recyclers",
    body: "Confirm incoming material transfers addressed to your organization.",
  },
  {
    title: "Admins",
    body: "Watch recovery analytics, set reward rates, approve points and partners, and reverse errors.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user, loading } = useSession();

  useEffect(() => {
    if (user) router.replace(ROLE_HOME[user.role]);
  }, [user, router]);

  return (
    <>
      <Nav user={user} />
      <main className="container">
        <section className="hero">
          <h1>BlueLoop</h1>
          <p>
            Coordinating marine-litter recovery at Eleko Beach, Lagos — with
            BlueBank rewards that turn collected waste into real incentive.
          </p>
          {!loading && !user && (
            <div className="row" style={{ justifyContent: "center" }}>
              <Link href="/register" className="btn btn-primary">
                Register as a participant
              </Link>
              <Link href="/login" className="btn btn-secondary">
                Sign in
              </Link>
            </div>
          )}
        </section>

        <div className="role-grid">
          {ROLES.map((r) => (
            <div className="card" key={r.title}>
              <h3>{r.title}</h3>
              <p className="card-subtitle" style={{ marginBottom: 0 }}>
                {r.body}
              </p>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}