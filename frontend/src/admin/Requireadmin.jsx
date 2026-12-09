import { Navigate } from "react-router-dom";

function getAdminUser() {
  try {
    return JSON.parse(localStorage.getItem("wmsu_user"));
  } catch {
    return null;
  }
}

export default function RequireAdmin({ children }) {
  const user = getAdminUser();

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/home" replace />;
  return children;
}
