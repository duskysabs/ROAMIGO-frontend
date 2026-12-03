"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import LogoutButton from "@/components/auth/LogoutButton";
import StaffIcon from "@/components/staff/StaffIcon";
import { useMobileNavigation } from "@/components/staff/useMobileNavigation";
import type { SessionUser } from "@/lib/auth/types";
import { isOperationsLinkActive, operationsInboxHref, operationsNavigation, type OperationsSection } from "@/lib/operations/navigation";

type Props = {
  user: SessionUser;
  section: OperationsSection;
  children: ReactNode;
  feedback?: ReactNode;
  onNavigate?: () => void;
};

export default function OperationsShell({ user, section, children, feedback, onNavigate }: Props) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState<Record<OperationsSection, boolean>>({ booking: section === "booking", accounting: section === "accounting" });
  const { open, setOpen, sidebarRef, mainRef, toggleRef } = useMobileNavigation();
  const groups = operationsNavigation(user.role);
  const currentGroup = groups.find(group => group.id === section);
  const isInbox = pathname === operationsInboxHref;
  const title = pathname === "/staff/profile" ? "My profile" : isInbox ? "Notifications" : currentGroup?.links.find(link => isOperationsLinkActive(pathname, link.href))?.label ?? "Help & User Guide";
  const name = user.displayName ?? user.email ?? "Staff";
  const role = user.role === "ADMIN" ? "Admin" : "Staff";
  const base = section === "accounting" ? "/accounting" : "/staff";
  function closeNavigation() {
    setOpen(false);
    onNavigate?.();
  }

  return <div className={`staff-portal operations-portal ${section === "accounting" ? "accounting-portal" : "booking-portal"}`}>
    <a className="staff-skip" href="#staff-content">Skip to content</a>
    <aside ref={sidebarRef} id="operations-navigation" className={`staff-sidebar ${open ? "is-open" : ""}`}>
      <button className="staff-nav-close" aria-label="Close operations navigation" onClick={() => setOpen(false)}>×</button>
      <Link href="/staff" className="staff-brand" onClick={closeNavigation}>
        <Image src="/images/staff/dashboard-imgPlanetjLogo1.png" alt="Planet J Rent A Car" width={54} height={54} />
        <span><strong>ROAMIGO</strong><small>Operations Portal</small></span>
      </Link>
      <div className="staff-role"><strong>Operations Workspace</strong><small>{role} access</small></div>
      <div className="operations-navigation-groups">
        {groups.map(group => <section key={group.id} aria-labelledby={`operations-${group.id}-heading`}>
          <h2 id={`operations-${group.id}-heading`} className="operations-nav-heading"><button type="button" className="operations-group-toggle"
            aria-expanded={expanded[group.id]} aria-controls={`operations-${group.id}-links`}
            onClick={() => setExpanded(current => ({ ...current, [group.id]: !current[group.id] }))}>
            <span>{group.label}</span><span className="operations-group-chevron" aria-hidden="true">{expanded[group.id] ? "⌄" : "›"}</span>
          </button></h2>
          <nav id={`operations-${group.id}-links`} hidden={!expanded[group.id]} aria-label={`${group.label} navigation`}>{group.links.map(link => <Link key={link.href} href={link.href}
            aria-current={isOperationsLinkActive(pathname, link.href) ? "page" : undefined} onClick={closeNavigation}>
            <StaffIcon name={link.icon} />{link.label}
          </Link>)}</nav>
        </section>)}
        <section aria-labelledby="operations-shared-heading">
          <h2 id="operations-shared-heading" className="operations-nav-heading">Workspace</h2>
          <nav aria-label="Workspace navigation"><Link href={operationsInboxHref} aria-current={isInbox ? "page" : undefined} onClick={closeNavigation}><StaffIcon name="notifications" />Notifications</Link></nav>
        </section>
        {user.role === "ADMIN" && <section aria-labelledby="operations-administration-heading">
          <h2 id="operations-administration-heading" className="operations-nav-heading">Administration</h2>
          <nav aria-label="Administration navigation"><Link href="/admin" onClick={closeNavigation}><StaffIcon name="dashboard" />Administration</Link></nav>
        </section>}
      </div>
      <div className="staff-sidebar-foot"><Link href="/staff/profile" onClick={closeNavigation}>My profile</Link><Link href={`${base}/help`} onClick={closeNavigation}><StaffIcon name="help" />Help & User Guide</Link>
        <div className="staff-signout"><StaffIcon name="logout" /><LogoutButton /></div>
      </div>
    </aside>
    {open ? <button className="staff-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} /> : null}
    <div ref={mainRef} className="staff-main"><header className="staff-topbar">
      <button ref={toggleRef} className="staff-menu-toggle" aria-label="Toggle operations navigation" aria-expanded={open} aria-controls="operations-navigation" onClick={() => setOpen(!open)}>☰</button>
      <div className="operations-page-context"><small>{isInbox ? "Operations" : currentGroup?.label}</small><strong>{title}</strong></div>
      <div className="staff-topbar-actions"><Link className="staff-notification-link" href={operationsInboxHref} aria-label="View notifications"><StaffIcon name="notifications" /></Link>
        <div className="staff-user"><span className="staff-avatar">{name.slice(0, 2).toUpperCase()}</span><span><strong title={name}>{name}</strong><small>{role} · Operations</small></span></div>
      </div>
    </header><main id="staff-content" tabIndex={-1} className="staff-content">{children}</main></div>
    {feedback}
  </div>;
}
