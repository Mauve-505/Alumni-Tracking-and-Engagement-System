import { NavLink } from "react-router-dom";
import "./Admin.css";

const LINKS = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/admin/verification", label: "Verification" },
  { to: "/admin/records", label: "Alumni Records" },
  { to: "/admin/surveys", label: "Surveys & Census" },
  { to: "/admin/content", label: "Content Management" },
  { to: "/admin/audit-log", label: "Audit Log" },
];

export default function AdminSidebar() {
  return (
    <aside className="adm_sidebar">
      <div className="adm_sidebar_brand">AlumLink Admin</div>
      <nav className="adm_sidebar_nav" aria-label="Admin navigation">
        {LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) => `adm_sidebar_link${isActive ? " active" : ""}`}
          >
            {link.label}
          </NavLink>
        ))}
      </nav>
      <NavLink to="/home" className="adm_sidebar_link adm_sidebar_exit">
        Back to site
      </NavLink>
    </aside>
  );
}
